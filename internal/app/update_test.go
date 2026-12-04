package app

import (
	"context"
	"os"
	"path/filepath"
	"testing"
	"time"

	"bmc-panel/internal/platform/update"
)

// fakeUpdater «скачивает» скрипт, который отвечает на version своей версией.
type fakeUpdater struct {
	rel     update.Release
	answers string // что напечатает новый файл на version
}

func (f fakeUpdater) Latest(context.Context) (update.Release, error) { return f.rel, nil }
func (f fakeUpdater) Download(_ context.Context, _ update.Release, dir string, progress func(d, t int64)) (string, error) {
	progress(5, 10)
	p := filepath.Join(dir, ".bmc-panel.new")
	return p, os.WriteFile(p, []byte("#!/bin/sh\necho "+f.answers+"\n"), 0o755)
}

func updatePanel(t *testing.T, answers string) (*Panel, string, chan struct{}) {
	p, _ := backupPanel(t)
	exe := filepath.Join(t.TempDir(), "bmc-panel")
	if err := os.WriteFile(exe, []byte("старая"), 0o755); err != nil {
		t.Fatal(err)
	}
	restarted := make(chan struct{}, 1)
	p.opt.Version = "v0.1.0"
	p.opt.Executable = exe
	p.opt.Updates = fakeUpdater{rel: update.Release{Version: "v0.2.0", Notes: "что нового"}, answers: answers}
	p.SetRestart(func() { restarted <- struct{}{} })
	return p, exe, restarted
}

func TestUpdateInstallsAndRestarts(t *testing.T) {
	p, exe, restarted := updatePanel(t, "v0.2.0")
	if err := p.StartUpdate("admin", "v0.2.0"); err == nil {
		t.Fatal("без проверки ставить нечего")
	}
	if err := p.CheckUpdate(context.Background()); err != nil {
		t.Fatal(err)
	}
	v := p.Update()
	if !v.Available || v.Latest.Version != "v0.2.0" || v.Dev {
		t.Fatalf("после проверки: %+v", v)
	}
	if err := p.StartUpdate("admin", "v0.3.0"); err == nil {
		t.Fatal("ставится только показанный выпуск")
	}
	if err := p.StartUpdate("admin", "v0.2.0"); err != nil {
		t.Fatal(err)
	}
	select {
	case <-restarted:
	case <-time.After(5 * time.Second):
		t.Fatalf("перезапуска не было: %+v", p.Update())
	}
	if b, _ := os.ReadFile(exe); string(b) == "старая" {
		t.Fatal("файл не подменён")
	}
	if s := p.Update().State; s != "restarting" {
		t.Fatalf("состояние %s", s)
	}
}

func TestUpdateRejectsWrongBinary(t *testing.T) {
	p, exe, restarted := updatePanel(t, "v9.9.9")
	_ = p.CheckUpdate(context.Background())
	if err := p.StartUpdate("admin", "v0.2.0"); err != nil {
		t.Fatal(err)
	}
	for i := 0; i < 100 && p.Update().State != "failed"; i++ {
		time.Sleep(20 * time.Millisecond)
	}
	if v := p.Update(); v.State != "failed" || v.Error == "" {
		t.Fatalf("файл не той версии должен отказать: %+v", v)
	}
	if b, _ := os.ReadFile(exe); string(b) != "старая" {
		t.Fatal("старый файл должен остаться")
	}
	select {
	case <-restarted:
		t.Fatal("перезапуска быть не должно")
	default:
	}
}

func TestDevBuildGetsNoUpdates(t *testing.T) {
	p, _, _ := updatePanel(t, "v0.2.0")
	p.opt.Version = "dev"
	_ = p.CheckUpdate(context.Background())
	if v := p.Update(); v.Available || !v.Dev {
		t.Fatalf("dev: %+v", v)
	}
}
