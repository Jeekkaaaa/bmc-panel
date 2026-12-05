package app

import (
	"context"
	"testing"

	"bmc-panel/internal/bmc"
)

// После правки порогов датчик отдаёт новые пороги и исходные — те, что были до правки.
func TestOriginalThresholds(t *testing.T) {
	p, _ := backupPanel(t)
	ctx := context.Background()
	p.poll(ctx)
	var name string
	var before bmc.Thresholds
	for _, s := range p.Sensors() {
		if s.Original == nil {
			t.Fatalf("%s: после опроса исходные пороги должны быть запомнены", s.Name)
		}
		if name == "" && s.Thresholds.UC != nil {
			name, before = s.Name, s.Thresholds
		}
	}
	if name == "" {
		t.Fatal("в заглушке нет датчика с верхним критическим порогом")
	}
	changed := before
	uc := *before.UC + 5
	changed.UC = &uc
	if err := p.SetThresholds(ctx, "admin", name, changed); err != nil {
		t.Fatal(err)
	}
	p.poll(ctx)
	for _, s := range p.Sensors() {
		if s.Name != name {
			continue
		}
		if s.Thresholds.UC == nil || *s.Thresholds.UC != uc {
			t.Fatalf("новый порог не применился: %+v", s.Thresholds)
		}
		if s.Original == nil || s.Original.Thresholds.UC == nil || *s.Original.Thresholds.UC != *before.UC {
			t.Fatalf("исходный порог должен остаться прежним %v: %+v", *before.UC, s.Original)
		}
		return
	}
	t.Fatal("датчик пропал")
}
