package app

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"sync/atomic"
	"testing"
	"time"

	"bmc-panel/internal/bmc"
	"bmc-panel/internal/bmc/fake"
	"bmc-panel/internal/platform/store"
)

// lanPanel — панель на заглушке; found решает, находится ли BMC после смены сети.
func lanPanel(t *testing.T, found *atomic.Bool) (*Panel, *fake.Client) {
	t.Helper()
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	f := fake.New()
	f.Delay = 0
	opt := Options{
		Host: func() string { return "192.0.2.107" },
		Rediscover: func(context.Context) (string, error) {
			if found.Load() {
				return "192.0.2.50", nil
			}
			return "", errors.New("не найден")
		},
	}
	p := New(f, st, opt, slog.New(slog.NewTextHandler(io.Discard, nil)))
	p.lanWait = 400 * time.Millisecond
	return p, f
}

func waitLan(t *testing.T, p *Panel, state string) *LanChange {
	t.Helper()
	for range 100 {
		if c := p.LanChangeStatus(); c != nil && c.State == state {
			return c
		}
		select {
		case p.lanKick <- struct{}{}:
		default:
		}
		time.Sleep(20 * time.Millisecond)
	}
	t.Fatalf("смена сети не дошла до %q: %+v", state, p.LanChangeStatus())
	return nil
}

var newLan = bmc.LanConfig{Source: "static", IP: "192.0.2.50", Mask: "255.255.255.0", Gateway: "192.0.2.1"}

func TestLanConfirm(t *testing.T) {
	var found atomic.Bool
	found.Store(true)
	p, _ := lanPanel(t, &found)
	if err := p.SetLan(context.Background(), "admin", newLan); err != nil {
		t.Fatal(err)
	}
	if err := p.SetLan(context.Background(), "admin", newLan); err == nil {
		t.Fatal("вторая смена до подтверждения должна быть отклонена")
	}
	c := waitLan(t, p, LanWaiting)
	if c.Host != "192.0.2.50" || c.Old.Source != "dhcp" {
		t.Fatalf("смена: %+v", c)
	}
	if err := p.ConfirmLan("admin"); err != nil {
		t.Fatal(err)
	}
	time.Sleep(600 * time.Millisecond) // срок прошёл, но подтверждённое не откатывается
	if c := p.LanChangeStatus(); c.State != LanConfirmed {
		t.Fatalf("после подтверждения: %+v", c)
	}
}

func TestLanRevertOnTimeout(t *testing.T) {
	var found atomic.Bool
	found.Store(true)
	p, f := lanPanel(t, &found)
	if err := p.SetLan(context.Background(), "admin", newLan); err != nil {
		t.Fatal(err)
	}
	waitLan(t, p, LanWaiting)
	waitLan(t, p, LanReverted)
	if l, _ := f.Lan(context.Background()); l.Source != "dhcp" {
		t.Fatalf("после отката сеть %+v, ждали dhcp", l)
	}
}

func TestLanConfirmNeedsFound(t *testing.T) {
	var found atomic.Bool
	p, _ := lanPanel(t, &found)
	if err := p.SetLan(context.Background(), "admin", newLan); err != nil {
		t.Fatal(err)
	}
	if err := p.ConfirmLan("admin"); err == nil {
		t.Fatal("подтверждать, пока BMC не найден, нельзя")
	}
	c := waitLan(t, p, LanFailed) // по сроку вернуть нечем: BMC не найден
	if c.Message == "" {
		t.Fatal("нужна подсказка, как вернуть вручную")
	}
}

func TestLanRevertNow(t *testing.T) {
	var found atomic.Bool
	found.Store(true)
	p, f := lanPanel(t, &found)
	p.lanWait = time.Hour
	if err := p.SetLan(context.Background(), "admin", newLan); err != nil {
		t.Fatal(err)
	}
	waitLan(t, p, LanWaiting)
	if err := p.RevertLan("admin"); err != nil {
		t.Fatal(err)
	}
	if c := p.LanChangeStatus(); c.State != LanReverted {
		t.Fatalf("после ручного отката: %+v", c)
	}
	if l, _ := f.Lan(context.Background()); l.Source != "dhcp" {
		t.Fatalf("сеть %+v", l)
	}
}
