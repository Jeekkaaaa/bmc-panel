package app

import "testing"

func TestCheckPanelPassword(t *testing.T) {
	cases := []struct {
		user, pass string
		ok         bool
	}{
		{"admin", "correct-horse-1", true},
		{"", "correct-horse-1", false},
		{"ad min", "correct-horse-1", false},
		{"ad:min", "correct-horse-1", false},
		{"admin", "short", false},
		{"админ", "пароль-на-русском", true},
	}
	for _, c := range cases {
		if err := CheckPanelPassword(c.user, c.pass); (err == nil) != c.ok {
			t.Errorf("%q/%q: %v", c.user, c.pass, err)
		}
	}
}

func TestSortCandidates(t *testing.T) {
	c := []SetupCandidate{{IP: "192.0.2.9"}, {IP: "192.0.2.107", Vendor: "AMI MegaRAC"}, {IP: "192.0.2.10"}}
	sortCandidates(c)
	if c[0].IP != "192.0.2.107" {
		t.Fatalf("опознанный BMC должен быть первым: %+v", c)
	}
}

func TestCheckServerName(t *testing.T) {
	for _, ok := range []string{"RD450x", "Сервер в гараже", "a"} {
		if CheckServerName(ok) != nil {
			t.Errorf("%q должно подойти", ok)
		}
	}
	for _, bad := range []string{"", "   ", "с\nпереводом", "очень-длинное-название-сервера-больше-сорока-символов"} {
		if CheckServerName(bad) == nil {
			t.Errorf("%q не должно подойти", bad)
		}
	}
	if !IsRD450x("ThinkServer RD450x") || IsRD450x("PowerEdge R730") {
		t.Error("IsRD450x")
	}
}
