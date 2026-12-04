package domain

import (
	"testing"
	"time"
)

func TestParseBMCLog(t *testing.T) {
	now := time.Date(2026, 12, 4, 18, 30, 0, 0, time.UTC)
	off := 4 * time.Hour // часы BMC в GMT+4
	e, ok := ParseBMCLog("Dec  4 22:24:30 AB12CD34 lighttpd[4956]: [4956 INFO]https Login from IP:192.0.2.222 user:bmcadmin", off, now)
	if !ok || e.Channel != "веб" || e.Action != "вход" || e.IP != "192.0.2.222" || e.User != "bmcadmin" || e.Severity != StatusOK {
		t.Fatalf("вход: %+v", e)
	}
	if want := time.Date(2026, 12, 4, 18, 24, 30, 0, time.UTC); !e.Time.Equal(want) {
		t.Fatalf("время %v, ждали %v", e.Time, want)
	}
	e, _ = ParseBMCLog("Dec  4 21:00:01 AB12CD34 sshd[901]: [901 INFO]SSHD session timeout from IP:192.0.2.222 user:bmcadmin", off, now)
	if e.Channel != "SSH" || e.Action != "сеанс истёк" {
		t.Fatalf("тайм-аут: %+v", e)
	}
	e, _ = ParseBMCLog("Dec  4 21:00:01 AB12CD34 lighttpd[1]: [1 INFO]https Login Failed from IP:192.0.2.92 user:admin", off, now)
	if e.Action != "неудачный вход" || e.Severity != StatusWarn {
		t.Fatalf("неудачный: %+v", e)
	}
	// запись конца декабря, прочитанная в январе, — прошлого года
	e, _ = ParseBMCLog("Dec 31 23:00:00 AB12CD34 x[1]: [1 INFO]https Login from IP:1.2.3.4 user:u", 0, time.Date(2027, 1, 2, 0, 0, 0, 0, time.UTC))
	if e.Time.Year() != 2026 {
		t.Fatalf("год %d", e.Time.Year())
	}
	// незнакомая запись — как есть
	e, ok = ParseBMCLog("Dec  4 21:00:01 AB12CD34 ipmi[1]: [1 INFO]something else", off, now)
	if !ok || e.Action != "something else" || e.Channel != "" {
		t.Fatalf("прочее: %+v", e)
	}
	if _, ok := ParseBMCLog("мусор", off, now); ok {
		t.Fatal("мусор не должен разбираться")
	}
}
