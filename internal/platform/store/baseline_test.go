package store

import "testing"

// Исходные пороги запоминаются один раз: повторная запись их не меняет.
func TestBaselineSavedOnce(t *testing.T) {
	s, err := Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	defer s.Close()
	if err := s.SaveBaseline("CPU1 Temp", `{"uc":95}`, 100); err != nil {
		t.Fatal(err)
	}
	if err := s.SaveBaseline("CPU1 Temp", `{"uc":80}`, 200); err != nil {
		t.Fatal(err)
	}
	m, err := s.Baselines()
	if err != nil {
		t.Fatal(err)
	}
	if b := m["CPU1 Temp"]; b.Thresholds != `{"uc":95}` || b.TS != 100 {
		t.Fatalf("исходные пороги перезаписаны: %+v", b)
	}
}
