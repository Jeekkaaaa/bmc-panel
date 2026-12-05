package app

import (
	"context"
	"log/slog"
	"os"
	"path/filepath"
	"regexp"
	"time"

	"bmc-panel/internal/kvm"
)

// kvmIdle — через сколько гасить экран, если его никто не смотрит: JViewer держит сессию KVM у BMC.
const kvmIdle = 5 * time.Minute

func (p *Panel) KVMStatus() kvm.Status {
	if p.opt.KVM == nil {
		return kvm.Status{Error: "экран KVM в этой панели выключен"}
	}
	st := p.opt.KVM.Status()
	p.kvmMu.Lock()
	defer p.kvmMu.Unlock()
	if p.kvmTry > 0 {
		st.Retry, st.RetryMax = p.kvmTry, kvmRetries
	}
	st.Retrying = p.kvmWatching && p.kvmTry > 0 && !st.Running
	st.GaveUp = p.kvmGaveUp
	st.Watching = p.kvmWatching
	return st
}

// KVMStart берёт у BMC файл запуска клиента KVM и поднимает виртуальный экран с ним.
func (p *Panel) KVMStart(ctx context.Context, user string) error {
	if p.opt.KVM == nil {
		return ErrConflict{"экран KVM в этой панели выключен"}
	}
	if p.opt.KVM.Status().Running {
		return nil
	}
	return p.audit(user, "kvm.open", nil, func() error {
		if err := p.kvmLaunch(ctx); err != nil {
			return err
		}
		p.idleCheck()
		p.kvmMu.Lock()
		p.kvmGen++
		gen := p.kvmGen
		p.kvmTry, p.kvmWatching, p.kvmGaveUp = 0, true, false
		p.kvmMu.Unlock()
		go p.kvmWatch(gen)
		return nil
	})
}

// kvmLaunch берёт у BMC свежий файл запуска (ключ в нём одноразовый) и запускает клиент.
func (p *Panel) kvmLaunch(ctx context.Context) error {
	l, err := p.bmc.KVM(ctx)
	if err != nil {
		return err
	}
	if l.JNLP == nil {
		return p.opt.KVM.Start(ctx, nil, nil)
	}
	launch, err := kvm.ParseJNLP(l.JNLP)
	if err != nil {
		p.saveBadJNLP(l.JNLP)
		return err
	}
	return p.opt.KVM.Start(ctx, &launch, kvm.Fetch(l.Fetch))
}

// KVMChrome показывает или прячет меню и кнопки JViewer (нужны для Virtual Media и раскладки).
func (p *Panel) KVMChrome(on bool) error {
	if p.opt.KVM == nil {
		return ErrConflict{"экран KVM в этой панели выключен"}
	}
	p.opt.KVM.SetChrome(on)
	return nil
}

func (p *Panel) KVMStop(user string) error {
	if p.opt.KVM == nil {
		return nil
	}
	p.kvmMu.Lock()
	if p.kvmTimer != nil {
		p.kvmTimer.Stop() // иначе таймер прошлого запуска погасит следующий
	}
	p.kvmGen++ // слежка за кадрами останавливается
	p.kvmTry, p.kvmWatching, p.kvmGaveUp = 0, false, false
	p.kvmMu.Unlock()
	return p.audit(user, "kvm.close", nil, func() error { p.opt.KVM.Stop(); return nil })
}

// KVMViewer отмечает зрителя и отдаёт адрес VNC. done вызывается, когда зритель ушёл.
func (p *Panel) KVMViewer() (addr string, done func(), err error) {
	if p.opt.KVM == nil || !p.opt.KVM.Status().Running {
		return "", nil, ErrConflict{"экран не запущен"}
	}
	p.kvmMu.Lock()
	p.kvmViewers++
	p.kvmMu.Unlock()
	return p.opt.KVM.Addr(), func() {
		p.kvmMu.Lock()
		p.kvmViewers--
		p.kvmMu.Unlock()
		p.idleCheck()
	}, nil
}

// idleCheck гасит экран, если за kvmIdle к нему так никто и не подключился.
func (p *Panel) idleCheck() {
	p.kvmMu.Lock()
	defer p.kvmMu.Unlock()
	if p.kvmViewers > 0 {
		return
	}
	if p.kvmTimer != nil {
		p.kvmTimer.Stop()
	}
	since := p.opt.KVM.Status().Since
	p.kvmTimer = time.AfterFunc(kvmIdle, func() {
		p.kvmMu.Lock()
		idle := p.kvmViewers == 0
		p.kvmMu.Unlock()
		st := p.opt.KVM.Status()
		// Since сверяется, чтобы таймер не погасил экран, включённый уже после него.
		if idle && st.Running && st.Since.Equal(since) {
			_ = p.audit("панель", "kvm.close", map[string]string{"why": "никто не смотрит 5 минут"}, func() error { p.opt.KVM.Stop(); return nil })
		}
	})
}

var secretArg = regexp.MustCompile(`(<argument>-(?:kvmtoken|webcookie)</argument>\s*<argument>)[^<]*`)

// saveBadJNLP кладёт неразобранный файл запуска в папку экрана, без одноразового ключа и cookie,
// чтобы было видно, что именно прислал BMC.
func (p *Panel) saveBadJNLP(b []byte) {
	if p.opt.KVM == nil {
		return
	}
	clean := secretArg.ReplaceAll(b, []byte("${1}…"))
	path := filepath.Join(p.opt.KVM.Dir(), "bad.jnlp")
	if err := os.WriteFile(path, clean, 0o600); err != nil {
		slog.Warn("файл запуска KVM не сохранить", "err", err)
		return
	}
	slog.Warn("файл запуска KVM без jar сохранён", "path", path, "bytes", len(b))
}
