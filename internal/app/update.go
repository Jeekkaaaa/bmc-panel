package app

import (
	"context"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"time"

	"bmc-panel/internal/platform/update"
)

// Updater — откуда панель берёт свои новые выпуски (platform/update.Source или подмена в тестах).
type Updater interface {
	Latest(ctx context.Context) (update.Release, error)
	Download(ctx context.Context, rel update.Release, dir string, progress func(done, total int64)) (string, error)
}

const (
	KVUpdateAuto  = "update_auto" // off — не проверять самой
	updateEvery   = 6 * time.Hour
	updateFirstIn = time.Minute
)

// UpdateView — GET /api/update.
type UpdateView struct {
	Current   string          `json:"current"`
	Latest    *update.Release `json:"latest"`
	Available bool            `json:"available"`
	Checked   *time.Time      `json:"checked"`
	Error     string          `json:"error"`
	Auto      bool            `json:"auto"`
	Dev       bool            `json:"dev"` // сборка для разработки: обновлений не получает
	// State: idle, downloading, installing, restarting, failed.
	State string `json:"state"`
	Done  int64  `json:"done"`
	Total int64  `json:"total"`
}

type updateState struct {
	mu      sync.Mutex
	latest  *update.Release
	checked time.Time
	err     string
	state   string
	done    int64
	total   int64
}

func (p *Panel) updateAuto() bool {
	v, _ := p.store.Get(KVUpdateAuto)
	return v != "off"
}

func (p *Panel) Update() UpdateView {
	u := &p.upd
	u.mu.Lock()
	defer u.mu.Unlock()
	v := UpdateView{Current: p.opt.Version, Latest: u.latest, Error: u.err, Auto: p.updateAuto(), State: u.state,
		Done: u.done, Total: u.total, Dev: !strings.HasPrefix(p.opt.Version, "v")}
	if v.State == "" {
		v.State = "idle"
	}
	if !u.checked.IsZero() {
		t := u.checked
		v.Checked = &t
	}
	if u.latest != nil {
		v.Available = update.Newer(u.latest.Version, p.opt.Version)
	}
	return v
}

// CheckUpdate спрашивает последний выпуск.
func (p *Panel) CheckUpdate(ctx context.Context) error {
	if p.opt.Updates == nil {
		return ErrConflict{Msg: "обновления не настроены"}
	}
	ctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	defer cancel()
	rel, err := p.opt.Updates.Latest(ctx)
	u := &p.upd
	u.mu.Lock()
	defer u.mu.Unlock()
	u.checked = time.Now()
	if err != nil {
		u.err = err.Error()
		return err
	}
	u.err, u.latest = "", &rel
	if update.Newer(rel.Version, p.opt.Version) {
		p.log.Info("есть новый выпуск панели", "сейчас", p.opt.Version, "выпуск", rel.Version)
	}
	return nil
}

// SetUpdateAuto включает и выключает фоновую проверку.
func (p *Panel) SetUpdateAuto(user string, on bool) error {
	v := map[bool]string{true: "on", false: "off"}[on]
	return p.audit(user, "update.auto", map[string]string{"auto": v}, func() error { return p.store.Set(KVUpdateAuto, v) })
}

// updateLoop проверяет выпуски раз в 6 часов, если не выключено. Ставит — только человек.
func (p *Panel) updateLoop(ctx context.Context) {
	if p.opt.Updates == nil {
		return
	}
	t := time.NewTimer(updateFirstIn)
	defer t.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-t.C:
		}
		if p.updateAuto() {
			if err := p.CheckUpdate(ctx); err != nil {
				p.log.Warn("проверка обновлений", "err", err)
			}
		}
		t.Reset(updateEvery)
	}
}

func (p *Panel) setUpdate(state string, done, total int64, errText string) {
	p.upd.mu.Lock()
	p.upd.state, p.upd.done, p.upd.total = state, done, total
	if errText != "" {
		p.upd.err = errText
	}
	p.upd.mu.Unlock()
}

// StartUpdate ставит выпуск version (тот, что показан как доступный): скачивает, сверяет сумму,
// проверяет, что новый файл запускается, подменяет свой исполняемый файл и перезапускается.
func (p *Panel) StartUpdate(user, version string) error {
	if p.opt.Updates == nil || p.opt.Restart == nil {
		return ErrConflict{Msg: "обновление из панели недоступно: обновите установщиком"}
	}
	v := p.Update()
	switch {
	case v.State == "downloading" || v.State == "installing" || v.State == "restarting":
		return ErrConflict{Msg: "обновление уже идёт"}
	case v.Latest == nil || !v.Available:
		return ErrConflict{Msg: "нового выпуска нет: проверьте обновления"}
	case v.Latest.Version != version:
		return ErrConflict{Msg: "выпуск сменился, обновите страницу"}
	}
	exe := p.opt.Executable
	if exe == "" {
		var err error
		if exe, err = os.Executable(); err != nil {
			return err
		}
		if exe, err = filepath.EvalSymlinks(exe); err != nil {
			return err
		}
	}
	rel := *v.Latest
	p.setUpdate("downloading", 0, 0, "")
	p.upd.mu.Lock()
	p.upd.err = ""
	p.upd.mu.Unlock()
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), 10*time.Minute)
		defer cancel()
		err := p.audit(user, "panel.update", map[string]string{"from": p.opt.Version, "to": rel.Version}, func() error {
			path, err := p.opt.Updates.Download(ctx, rel, filepath.Dir(exe), func(d, t int64) { p.setUpdate("downloading", d, t, "") })
			if err != nil {
				return err
			}
			p.setUpdate("installing", 0, 0, "")
			out, err := exec.CommandContext(ctx, path, "version").Output()
			if got := strings.TrimSpace(string(out)); err != nil || got != rel.Version {
				os.Remove(path)
				return fmt.Errorf("новый файл не запустился или не той версии (%q)", got)
			}
			if err := os.Rename(path, exe); err != nil {
				os.Remove(path)
				return fmt.Errorf("не удалось заменить %s: %w", exe, err)
			}
			return nil
		})
		if err != nil {
			p.log.Warn("обновление не удалось", "err", err)
			p.setUpdate("failed", 0, 0, err.Error())
			return
		}
		p.log.Info("панель обновлена, перезапуск", "выпуск", rel.Version)
		p.setUpdate("restarting", 0, 0, "")
		time.Sleep(time.Second) // дать странице увидеть «перезапуск»
		p.opt.Restart()
	}()
	return nil
}

// SetRestart задаёт перезапуск после обновления; вызывается до Run.
func (p *Panel) SetRestart(fn func()) { p.opt.Restart = fn }
