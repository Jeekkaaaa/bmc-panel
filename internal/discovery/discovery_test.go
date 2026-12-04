package discovery

import (
	"context"
	"errors"
	"net"
	"testing"
	"time"
)

func TestHosts(t *testing.T) {
	h, err := hosts("192.0.2.0/24")
	if err != nil || len(h) != 254 || h[0] != "192.0.2.1" || h[253] != "192.0.2.254" {
		t.Fatalf("%d %v", len(h), err)
	}
	if _, err := hosts("192.0.0.0/16"); err == nil {
		t.Fatal("/16 сканировать нельзя")
	}
}

// Ответчик на 127.0.0.1:623 нужен root; проверяем разбор и Finder через подмену.
func TestPong(t *testing.T) {
	pong := []byte{0x06, 0x00, 0xff, 0x06, 0x00, 0x00, 0x11, 0xbe, 0x40, 0x2a, 0x00, 0x10}
	if !isPong(pong) || isPong(presencePing) {
		t.Fatal("pong")
	}
}

func TestFinderKnownFirst(t *testing.T) {
	calls := 0
	f := Finder{Subnets: []string{"127.0.0.0/30"}, Timeout: 50 * time.Millisecond, Verify: func(ctx context.Context, h string) error {
		calls++
		if h == "192.0.2.107" {
			return nil
		}
		return errors.New("не наш")
	}}
	h, err := f.Find(context.Background(), "192.0.2.107")
	if err != nil || h != "192.0.2.107" || calls != 1 {
		t.Fatalf("%q %v %d", h, err, calls)
	}
	if _, err := f.Find(context.Background(), "192.0.2.1"); err == nil {
		t.Fatal("ждали ошибку: в 127.0.0.0/30 нет BMC")
	}
	_ = net.IPv4len
}
