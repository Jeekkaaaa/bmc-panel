package store

import (
	"testing"
	"time"
)

func TestStore(t *testing.T) {
	s, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	v := 41.0
	now := time.Now()
	for i := 0; i < 10; i++ {
		if err := s.AddReadings(now.Add(-time.Duration(i)*time.Minute), map[string]*float64{"CPU1 Temp": &v, "Inlet": nil}); err != nil {
			t.Fatal(err)
		}
	}
	pts, err := s.History("CPU1 Temp", now.Add(-time.Hour), 100)
	if err != nil || len(pts) != 10 {
		t.Fatalf("история %d %v", len(pts), err)
	}
	if err := s.AddAudit(AuditEntry{Time: now, User: "admin", Action: "power.soft", Params: "{}", OK: true}); err != nil {
		t.Fatal(err)
	}
	a, _ := s.Audit(10)
	if len(a) != 1 || a[0].Action != "power.soft" {
		t.Fatalf("журнал %+v", a)
	}
	_ = s.SetHidden("System Fan2", true)
	h, _ := s.HiddenSensors()
	if !h["System Fan2"] {
		t.Fatal("скрытый датчик")
	}
	_ = s.AddSession("x", "admin", now.Add(time.Hour), "192.0.2.1", "test")
	if u, _ := s.SessionUser("x"); u != "admin" {
		t.Fatal("сессия")
	}
	_ = s.DeleteSession("x")
	if u, _ := s.SessionUser("x"); u != "" {
		t.Fatal("сессия не удалена")
	}
}

func TestLastPositive(t *testing.T) {
	s, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	zero, spin := 0.0, 1148.0
	t1 := time.Unix(1_800_000_000, 0)
	_ = s.AddReadings(t1, map[string]*float64{"Fan3": &spin, "Fan4": &zero, "Fan5": nil})
	_ = s.AddReadings(t1.Add(time.Minute), map[string]*float64{"Fan3": &zero, "Fan4": &zero})
	if got, err := s.LastPositive("Fan3"); err != nil || !got.Equal(t1) {
		t.Fatalf("Fan3: %v %v", got, err)
	}
	for _, name := range []string{"Fan4", "Fan5", "нет такого"} {
		if got, err := s.LastPositive(name); err != nil || !got.IsZero() {
			t.Fatalf("%s: %v %v", name, got, err)
		}
	}
}
