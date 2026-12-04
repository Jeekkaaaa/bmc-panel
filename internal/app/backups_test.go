package app

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"testing"
	"time"

	"bmc-panel/internal/bmc"
	"bmc-panel/internal/bmc/fake"
	"bmc-panel/internal/platform/store"
)

func backupPanel(t *testing.T) (*Panel, *fake.Client) {
	t.Helper()
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	f := fake.New()
	f.Delay = 0
	opt := Options{Host: func() string { return "192.0.2.107" }}
	return New(f, st, opt, slog.New(slog.NewTextHandler(io.Discard, nil))), f
}

// waitTask ждёт конца фоновой операции с копиями.
func waitTask(t *testing.T, p *Panel) BackupTask {
	t.Helper()
	for i := 0; i < 200; i++ {
		v, _ := p.ConfigBackups()
		if v.Task != nil && v.Task.Finished != nil {
			return *v.Task
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatal("операция не закончилась")
	return BackupTask{}
}

func TestConfigBackupAndDiff(t *testing.T) {
	p, f := backupPanel(t)
	if err := p.StartConfigBackup("admin"); err != nil {
		t.Fatal(err)
	}
	first := waitTask(t, p)
	if first.Error != "" || first.ID == 0 {
		t.Fatalf("первая копия: %+v", first)
	}
	// смена сети на «BMC» должна попасть в следующую копию как изменение
	if err := f.SetLan(context.Background(), bmc.LanConfig{Channel: 4, Source: "static", IP: "192.0.2.50", Mask: "255.255.255.0", Gateway: "192.0.2.1"}); err != nil {
		t.Fatal(err)
	}
	if err := p.StartConfigBackup("admin"); err != nil {
		t.Fatal(err)
	}
	second := waitTask(t, p)
	d, err := p.ConfigBackupDetail(second.ID)
	if err != nil {
		t.Fatal(err)
	}
	if d.PrevID != first.ID || d.SameAsPrev || len(d.Changes) != 1 || d.Changes[0].Name != "/conf/BMC1/lancfg0.ini" {
		t.Fatalf("сравнение: prev %d same %v changes %+v", d.PrevID, d.SameAsPrev, d.Changes)
	}
}

func TestAutoBackupSkipsSame(t *testing.T) {
	p, _ := backupPanel(t)
	p.autoBackup(context.Background())
	_ = p.store.Set(kvBackupChecked, "") // будто сутки прошли
	p.autoBackup(context.Background())
	v, _ := p.ConfigBackups()
	if len(v.Items) != 1 || v.Items[0].Kind != BackupAuto {
		t.Fatalf("ждали одну автоматическую копию: %+v", v.Items)
	}
	if v.Task == nil || v.Task.ID != 0 || v.Task.Note == "" || v.AutoChecked == nil {
		t.Fatalf("вторая проверка должна пройти без копии: %+v", v.Task)
	}
}

func TestRestoreNeedsConfirmAndSavesCurrent(t *testing.T) {
	p, _ := backupPanel(t)
	if err := p.SetServer("admin", "RD450x", ""); err != nil {
		t.Fatal(err)
	}
	_ = p.StartConfigBackup("admin")
	src := waitTask(t, p)
	var in ErrInput
	if err := p.StartConfigRestore("admin", src.ID, "yes"); !errors.As(err, &in) {
		t.Fatalf("без имени сервера восстановление не начинается: %v", err)
	}
	if err := p.StartConfigRestore("admin", src.ID, "rd450x"); err != nil {
		t.Fatal(err)
	}
	if err := p.StartConfigRestore("admin", src.ID, "RD450x"); err == nil {
		t.Fatal("вторая операция при идущей должна получить отказ")
	}
	done := waitTask(t, p)
	if done.Kind != "restore" || done.Error != "" {
		t.Fatalf("восстановление: %+v", done)
	}
	v, _ := p.ConfigBackups()
	if len(v.Items) != 2 || v.Items[0].Kind != BackupBeforeRestore || !v.Items[0].SameAsPrev {
		t.Fatalf("перед восстановлением нужна копия текущих настроек: %+v", v.Items)
	}
}

func TestImportRejectsJunk(t *testing.T) {
	p, _ := backupPanel(t)
	var in ErrInput
	if _, err := p.ImportConfigBackup("admin", []byte("<html>")); !errors.As(err, &in) {
		t.Fatalf("мусор не должен сохраняться: %v", err)
	}
	data, _ := fake.New().ConfigBackup(context.Background())
	id, err := p.ImportConfigBackup("admin", data)
	if err != nil || id == 0 {
		t.Fatal(id, err)
	}
	if err := p.DeleteConfigBackup("admin", id); err != nil {
		t.Fatal(err)
	}
	if err := p.DeleteConfigBackup("admin", id); !errors.As(err, &in) {
		t.Fatalf("удалённой копии нет: %v", err)
	}
}
