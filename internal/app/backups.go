package app

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"time"

	"bmc-panel/internal/domain"
	"bmc-panel/internal/platform/store"
)

const (
	backupAutoEvery  = 24 * time.Hour // как часто панель сама проверяет настройки BMC
	backupKeepAuto   = 30             // сколько автоматических копий хранить
	backupKeepBefore = 10             // сколько копий «перед восстановлением» хранить
	backupTaskWait   = 6 * time.Minute
	kvBackupChecked  = "backup.autoCheckedAt"
)

// Виды копий.
const (
	BackupManual        = "manual"
	BackupAuto          = "auto"
	BackupBeforeRestore = "before-restore"
	BackupImport        = "import"
)

// ConfigBackupInfo — копия в списке.
type ConfigBackupInfo struct {
	ID          int64     `json:"id"`
	Time        time.Time `json:"time"`
	User        string    `json:"user"`
	Kind        string    `json:"kind"`
	Fingerprint string    `json:"fingerprint"`
	Size        int       `json:"size"`
	// SameAsPrev — настройки те же, что в предыдущей (более старой) копии.
	SameAsPrev bool `json:"sameAsPrev"`
}

// BackupTask — идущая или последняя операция с копиями. Копия у BMC идёт до минуты,
// поэтому работа идёт в фоне, а страница опрашивает состояние.
type BackupTask struct {
	Kind     string     `json:"kind"` // backup | restore
	Step     string     `json:"step"`
	Started  time.Time  `json:"started"`
	Finished *time.Time `json:"finished"`
	Error    string     `json:"error"`
	ID       int64      `json:"id"` // новая копия или та, что восстанавливали
	Note     string     `json:"note"`
}

// ConfigBackupsView — страница копий.
type ConfigBackupsView struct {
	Items       []ConfigBackupInfo `json:"items"`
	Task        *BackupTask        `json:"task"`
	AutoChecked *time.Time         `json:"autoChecked"` // когда панель последний раз сама сверяла настройки
	AutoEvery   int                `json:"autoEveryHours"`
}

// ConfigBackupDetail — состав копии и чем она отличается от предыдущей.
type ConfigBackupDetail struct {
	ConfigBackupInfo
	Version    string                `json:"version"`
	Files      []domain.BackupFile   `json:"files"`
	PrevID     int64                 `json:"prevId"` // с какой копией сравнивали; 0 — это первая
	Changes    []domain.BackupChange `json:"changes"`
	ParseError string                `json:"parseError"`
}

func (p *Panel) ConfigBackups() (ConfigBackupsView, error) {
	list, err := p.store.ConfigBackups()
	if err != nil {
		return ConfigBackupsView{}, err
	}
	v := ConfigBackupsView{Items: make([]ConfigBackupInfo, 0, len(list)), AutoEvery: int(backupAutoEvery / time.Hour)}
	for i, b := range list {
		info := backupInfo(b)
		info.SameAsPrev = i+1 < len(list) && list[i+1].Fingerprint == b.Fingerprint
		v.Items = append(v.Items, info)
	}
	p.bkMu.Lock()
	if p.bkTask != nil {
		t := *p.bkTask
		v.Task = &t
	}
	p.bkMu.Unlock()
	if s, _ := p.store.Get(kvBackupChecked); s != "" {
		if t, err := time.Parse(time.RFC3339, s); err == nil {
			v.AutoChecked = &t
		}
	}
	return v, nil
}

func backupInfo(b store.ConfigBackup) ConfigBackupInfo {
	return ConfigBackupInfo{ID: b.ID, Time: b.Time, User: b.User, Kind: b.Kind, Fingerprint: b.Fingerprint, Size: b.Size}
}

func (p *Panel) backup(id int64) (store.ConfigBackup, error) {
	b, err := p.store.ConfigBackup(id)
	if errors.Is(err, store.ErrNotFound) {
		return b, ErrInput{Msg: fmt.Sprintf("копии №%d нет", id)}
	}
	return b, err
}

// ConfigBackupDetail разбирает копию и сравнивает с предыдущей по времени.
func (p *Panel) ConfigBackupDetail(id int64) (ConfigBackupDetail, error) {
	b, err := p.backup(id)
	if err != nil {
		return ConfigBackupDetail{}, err
	}
	d := ConfigBackupDetail{ConfigBackupInfo: backupInfo(b), Files: []domain.BackupFile{}, Changes: []domain.BackupChange{}}
	cur, err := domain.ParseBackup(b.Data)
	if err != nil {
		d.ParseError = err.Error()
		return d, nil
	}
	d.Version, d.Files = cur.Version, cur.Files
	list, err := p.store.ConfigBackups()
	if err != nil {
		return d, err
	}
	for i, x := range list {
		if x.ID != id || i+1 >= len(list) {
			continue
		}
		prev, err := p.store.ConfigBackup(list[i+1].ID)
		if err != nil {
			return d, err
		}
		if old, err := domain.ParseBackup(prev.Data); err == nil {
			d.PrevID, d.Changes = prev.ID, domain.DiffBackups(old, cur)
			d.SameAsPrev = old.Fingerprint == cur.Fingerprint
		}
	}
	return d, nil
}

// ConfigBackupFile — файл копии для скачивания.
func (p *Panel) ConfigBackupFile(id int64) (store.ConfigBackup, error) { return p.backup(id) }

// startTask занимает очередь операций с копиями: одновременно у BMC идёт только одна.
func (p *Panel) startTask(kind, step string) (*BackupTask, error) {
	p.bkMu.Lock()
	defer p.bkMu.Unlock()
	if t := p.bkTask; t != nil && t.Finished == nil {
		if t.Kind == "restore" {
			return nil, ErrConflict{Msg: "уже идёт восстановление настроек BMC, дождитесь конца"}
		}
		return nil, ErrConflict{Msg: "уже идёт копия настроек BMC, дождитесь конца"}
	}
	p.bkTask = &BackupTask{Kind: kind, Step: step, Started: time.Now().UTC()}
	return p.bkTask, nil
}

func (p *Panel) taskStep(t *BackupTask, step string) {
	p.bkMu.Lock()
	t.Step = step
	p.bkMu.Unlock()
}

func (p *Panel) taskDone(t *BackupTask, id int64, note string, err error) {
	p.bkMu.Lock()
	defer p.bkMu.Unlock()
	now := time.Now().UTC()
	t.Finished, t.ID, t.Note, t.Step = &now, id, note, ""
	if err != nil {
		t.Error = err.Error()
	}
}

// takeBackup забирает копию у BMC и сохраняет её. skipSame — не хранить, если настройки не менялись
// (автоматическая проверка); тогда id = 0, а note объясняет почему.
func (p *Panel) takeBackup(ctx context.Context, user, kind string, skipSame bool) (int64, string, error) {
	data, err := p.bmc.ConfigBackup(ctx)
	if err != nil {
		return 0, "", err
	}
	b, err := domain.ParseBackup(data)
	if err != nil {
		return 0, "", fmt.Errorf("BMC отдал непонятный файл: %w", err)
	}
	list, err := p.store.ConfigBackups()
	if err != nil {
		return 0, "", err
	}
	note := ""
	if len(list) > 0 && list[0].Fingerprint == b.Fingerprint {
		if skipSame {
			return 0, fmt.Sprintf("настройки не менялись с копии №%d", list[0].ID), nil
		}
		note = fmt.Sprintf("настройки те же, что в копии №%d", list[0].ID)
	}
	id, err := p.store.AddConfigBackup(store.ConfigBackup{Time: time.Now().UTC(), User: user, Kind: kind, Fingerprint: b.Fingerprint, Data: data})
	if err != nil {
		return 0, "", err
	}
	switch kind {
	case BackupAuto:
		_ = p.store.PruneConfigBackups(BackupAuto, backupKeepAuto)
	case BackupBeforeRestore:
		_ = p.store.PruneConfigBackups(BackupBeforeRestore, backupKeepBefore)
	}
	return id, note, nil
}

// StartConfigBackup запускает копию в фоне.
func (p *Panel) StartConfigBackup(user string) error {
	t, err := p.startTask("backup", "BMC собирает копию")
	if err != nil {
		return err
	}
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), backupTaskWait)
		defer cancel()
		var id int64
		var note string
		err := p.audit(user, "bmc.backup", nil, func() error {
			var err error
			id, note, err = p.takeBackup(ctx, user, BackupManual, false)
			return err
		})
		p.taskDone(t, id, note, err)
	}()
	return nil
}

// ImportConfigBackup сохраняет файл копии, принесённый с компьютера.
func (p *Panel) ImportConfigBackup(user string, data []byte) (int64, error) {
	var id int64
	err := p.audit(user, "bmc.backup.import", map[string]int{"size": len(data)}, func() error {
		b, err := domain.ParseBackup(data)
		if err != nil {
			return ErrInput{Msg: err.Error()}
		}
		id, err = p.store.AddConfigBackup(store.ConfigBackup{Time: time.Now().UTC(), User: user, Kind: BackupImport, Fingerprint: b.Fingerprint, Data: data})
		return err
	})
	return id, err
}

func (p *Panel) DeleteConfigBackup(user string, id int64) error {
	return p.audit(user, "bmc.backup.delete", map[string]int64{"id": id}, func() error {
		if err := p.store.DeleteConfigBackup(id); errors.Is(err, store.ErrNotFound) {
			return ErrInput{Msg: fmt.Sprintf("копии №%d нет", id)}
		} else if err != nil {
			return err
		}
		return nil
	})
}

// CheckRestoreConfirm — восстановление перезаписывает все настройки BMC, поэтому, как и снятие
// питания, требует ввести имя сервера.
func CheckRestoreConfirm(confirm, serverName string) error {
	if !strings.EqualFold(strings.TrimSpace(confirm), serverName) {
		return ErrInput{Msg: fmt.Sprintf("для восстановления введите имя сервера %s", serverName)}
	}
	return nil
}

// StartConfigRestore восстанавливает настройки BMC из копии. Перед этим панель сама делает копию
// текущих настроек (без неё восстановление не начнётся) и забирает журнал входов: BMC после
// восстановления перезапускается и журнал стирает.
func (p *Panel) StartConfigRestore(user string, id int64, confirm string) error {
	if err := CheckRestoreConfirm(confirm, p.ServerName()); err != nil {
		return err
	}
	src, err := p.backup(id)
	if err != nil {
		return err
	}
	if _, err := domain.ParseBackup(src.Data); err != nil {
		return ErrInput{Msg: "копия повреждена: " + err.Error()}
	}
	t, err := p.startTask("restore", "копия текущих настроек")
	if err != nil {
		return err
	}
	go func() {
		ctx, cancel := context.WithTimeout(context.Background(), backupTaskWait)
		defer cancel()
		var note string
		err := p.audit(user, "bmc.restore", map[string]int64{"id": id}, func() error {
			before, _, err := p.takeBackup(ctx, user, BackupBeforeRestore, false)
			if err != nil {
				return fmt.Errorf("не удалось сохранить текущие настройки, восстановление отменено: %w", err)
			}
			note = fmt.Sprintf("текущие настройки сохранены в копии №%d", before)
			p.taskStep(t, "журнал входов")
			if err := p.syncBMCLog(ctx); err != nil {
				p.log.Warn("журнал входов перед восстановлением", "err", err)
			}
			p.taskStep(t, "BMC восстанавливает настройки")
			return p.bmc.ConfigRestore(ctx, src.Data)
		})
		if err == nil {
			note += "; BMC перезапускается, связь вернётся через 1–3 минуты"
		}
		p.taskDone(t, id, note, err)
	}()
	return nil
}

// autoBackup раз в сутки сверяет настройки BMC и хранит копию, только если они изменились.
func (p *Panel) autoBackup(ctx context.Context) {
	if s, _ := p.store.Get(kvBackupChecked); s != "" {
		if t, err := time.Parse(time.RFC3339, s); err == nil && time.Since(t) < backupAutoEvery {
			return
		}
	}
	t, err := p.startTask("backup", "проверка настроек BMC")
	if err != nil {
		return // идёт ручная операция, проверим в следующий раз
	}
	ctx, cancel := context.WithTimeout(ctx, backupTaskWait)
	defer cancel()
	id, note, err := p.takeBackup(ctx, "панель", BackupAuto, true)
	if err == nil {
		_ = p.store.Set(kvBackupChecked, time.Now().UTC().Format(time.RFC3339))
	} else {
		p.log.Warn("автоматическая копия настроек BMC", "err", err)
	}
	p.taskDone(t, id, note, err)
}
