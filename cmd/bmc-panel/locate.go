package main

import (
	"context"
	"fmt"
	"log/slog"
	"strings"
	"sync"
	"time"

	"bmc-panel/internal/bmc/ipmitool"
	"bmc-panel/internal/discovery"
	"bmc-panel/internal/platform/config"
	"bmc-panel/internal/platform/store"
)

// locator держит текущий адрес BMC и умеет найти его заново (docs/discovery.md).
// Найденный адрес, MAC и серийный номер хранятся в базе панели.
type locator struct {
	cfg   config.Config
	creds *creds
	st    *store.Store
	log   *slog.Logger

	mu   sync.RWMutex
	host string
}

func newLocator(cfg config.Config, cr *creds, st *store.Store, log *slog.Logger) *locator {
	l := &locator{cfg: cfg, creds: cr, st: st, log: log}
	if h, _ := st.Get("bmc_host"); h != "" {
		l.host = h
	} else {
		l.host = cfg.BMCHost
	}
	return l
}

func (l *locator) Host() string {
	l.mu.RLock()
	defer l.mu.RUnlock()
	return l.host
}

func (l *locator) set(h string) {
	l.mu.Lock()
	l.host = h
	l.mu.Unlock()
	_ = l.st.Set("bmc_host", h)
}

// known — по чему узнаём «наш» BMC: MAC из настроек или запомненный, серийный номер.
func (l *locator) known() (mac, serial string) {
	mac = strings.ToUpper(l.cfg.BMCMAC)
	if mac == "" {
		mac, _ = l.st.Get("bmc_mac")
	}
	serial, _ = l.st.Get("bmc_serial")
	return
}

// verify подключается к кандидату по IPMI той же учёткой и сверяет MAC и серийный номер.
func (l *locator) verify(ctx context.Context, host string) error {
	r := ipmitool.NewRunner(func() ipmitool.Target {
		u, p := l.creds.get()
		return ipmitool.Target{Host: host, User: u, Password: p}
	})
	r.Timeout = 20 * time.Second
	c := ipmitool.New(r, l.cfg.LanChannel)
	lan, err := c.Lan(ctx)
	if err != nil {
		return fmt.Errorf("%s: %w", host, err)
	}
	fru, err := c.FRU(ctx)
	if err != nil {
		return fmt.Errorf("%s: %w", host, err)
	}
	mac, serial := l.known()
	switch {
	case mac != "" && lan.MAC != mac:
		return fmt.Errorf("%s: MAC %s, а ждали %s", host, lan.MAC, mac)
	case serial != "" && fru.Serial != serial:
		return fmt.Errorf("%s: серийный номер %s, а ждали %s", host, fru.Serial, serial)
	}
	if mac == "" {
		_ = l.st.Set("bmc_mac", lan.MAC)
	}
	if serial == "" && fru.Serial != "" {
		_ = l.st.Set("bmc_serial", fru.Serial)
	}
	return nil
}

// adopt — мастер выбрал BMC: запомнить адрес, MAC и серийный номер заново.
func (l *locator) adopt(host, mac, serial string) {
	l.set(host)
	_ = l.st.Set("bmc_mac", strings.ToUpper(mac))
	_ = l.st.Set("bmc_serial", serial)
}

// Rediscover проверяет текущий адрес и, если он не наш или молчит, ищет BMC в подсетях.
func (l *locator) Rediscover(ctx context.Context) (string, error) {
	if !l.creds.configured() {
		return "", fmt.Errorf("доступ к BMC не задан: пройдите первичную настройку")
	}
	f := discovery.Finder{Subnets: l.cfg.BMCSubnets, Verify: l.verify}
	h, err := f.Find(ctx, l.Host())
	if err != nil {
		return "", err
	}
	if h != l.Host() {
		l.log.Info("BMC найден по новому адресу", "было", l.Host(), "стало", h)
	}
	l.set(h)
	return h, nil
}
