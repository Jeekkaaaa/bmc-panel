package main

import (
	"bufio"
	"context"
	"fmt"
	"math"
	"net"
	"os"
	"strings"
	"time"

	"bmc-panel/internal/app"
	"bmc-panel/internal/bmc/ipmitool"
	"bmc-panel/internal/bmc/web"
	"bmc-panel/internal/discovery"
	"bmc-panel/internal/platform/config"
)

// realSetup — мастер на настоящей сети: IPMI-пинг по подсетям, опознание по вебу, проверка учётки.
type realSetup struct {
	cfg   config.Config
	creds *creds
	loc   *locator
}

func (s *realSetup) Subnets() []string   { return s.cfg.BMCSubnets }
func (s *realSetup) BMCConfigured() bool { return s.creds.configured() }

func (s *realSetup) Scan(ctx context.Context, progress func(done, total int), found func(app.SetupCandidate)) error {
	return discovery.ScanEach(ctx, s.cfg.BMCSubnets, 800*time.Millisecond, progress, func(ip string, rtt time.Duration) {
		c := app.SetupCandidate{IP: ip, MS: int(math.Max(1, math.Round(float64(rtt)/float64(time.Millisecond)))), MAC: arpMAC(ip)}
		c.Title, c.Vendor, c.Web = web.Identify(ctx, ip)
		c.KVM = tcpOpen(ctx, ip, "7578")
		found(c)
	})
}

func tcpOpen(ctx context.Context, host, port string) bool {
	d := net.Dialer{Timeout: 1500 * time.Millisecond}
	c, err := d.DialContext(ctx, "tcp", net.JoinHostPort(host, port))
	if err != nil {
		return false
	}
	_ = c.Close()
	return true
}

// arpMAC — MAC из таблицы ARP; есть, только если BMC в той же сети, что панель.
func arpMAC(ip string) string {
	f, err := os.Open("/proc/net/arp")
	if err != nil {
		return ""
	}
	defer f.Close()
	sc := bufio.NewScanner(f)
	for sc.Scan() {
		fs := strings.Fields(sc.Text())
		if len(fs) >= 4 && fs[0] == ip && fs[3] != "00:00:00:00:00:00" {
			return strings.ToUpper(fs[3])
		}
	}
	return ""
}

// ipmiError — понятная причина вместо вывода ipmitool.
func ipmiError(err error) string {
	m := err.Error()
	switch {
	case strings.Contains(m, "RAKP") || strings.Contains(m, "nauthorized") || strings.Contains(m, "password"):
		return "BMC не принял учётку: проверьте имя и пароль"
	case strings.Contains(m, "Unable to establish") || strings.Contains(m, "timeout") || strings.Contains(m, "deadline"):
		return "BMC не ответил по IPMI: выключен IPMI по сети или не тот адрес"
	case strings.Contains(m, "privilege") || strings.Contains(m, "Privilege"):
		return "у учётки нет прав администратора"
	}
	return m
}

func (s *realSetup) Check(ctx context.Context, host, user, pass string, step func(app.CheckStep)) (app.SetupBMC, error) {
	var info app.SetupBMC
	fail := func(key, detail string) (app.SetupBMC, error) {
		step(app.CheckStep{Key: key, State: "fail", Detail: detail})
		return info, fmt.Errorf("%s", detail)
	}

	step(app.CheckStep{Key: "net", State: "run"})
	t := time.Now()
	if !discovery.Ping(ctx, host, 2*time.Second) {
		return fail("net", "по этому адресу никто не ответил на IPMI (623/udp)")
	}
	ms := time.Since(t).Milliseconds()
	webUp := tcpOpen(ctx, host, "443")
	if webUp {
		step(app.CheckStep{Key: "net", State: "ok", Value: fmt.Sprintf("%d мс", max(ms, 1))})
	} else {
		step(app.CheckStep{Key: "net", State: "warn", Detail: "IPMI отвечает, веб (443) — нет: экран и часть настроек будут недоступны", Value: fmt.Sprintf("%d мс", max(ms, 1))})
	}

	step(app.CheckStep{Key: "ipmi", State: "run"})
	r := ipmitool.NewRunner(func() ipmitool.Target { return ipmitool.Target{Host: host, User: user, Password: pass} })
	r.Timeout = 25 * time.Second
	c := ipmitool.New(r, s.cfg.LanChannel)
	lan, err := c.Lan(ctx)
	if err != nil {
		return fail("ipmi", ipmiError(err))
	}
	info.MAC = lan.MAC
	step(app.CheckStep{Key: "ipmi", State: "ok", Detail: "вход и права администратора, MAC " + lan.MAC, Value: "lanplus"})

	step(app.CheckStep{Key: "web", State: "run"})
	if !webUp {
		step(app.CheckStep{Key: "web", State: "warn", Detail: "веб не отвечает, проверим позже"})
	} else {
		w := web.New(func() web.Target { return web.Target{Host: host, User: user, Password: pass} })
		recs, err := w.Call(ctx, "getrole", nil)
		cctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		w.Close(cctx)
		cancel()
		switch {
		case err != nil:
			step(app.CheckStep{Key: "web", State: "warn", Detail: "в веб не пустило: " + err.Error() + ". IPMI работает, экран и копии настроек — нет"})
		case len(recs) > 0 && fmt.Sprint(recs[0]["CURPRIV"]) != "4":
			step(app.CheckStep{Key: "web", State: "warn", Detail: "в вебе у учётки не администратор: часть настроек будет недоступна"})
		default:
			step(app.CheckStep{Key: "web", State: "ok", Detail: "вход по той же учётке, администратор"})
		}
	}

	step(app.CheckStep{Key: "board", State: "run"})
	if fru, err := c.FRU(ctx); err != nil {
		step(app.CheckStep{Key: "board", State: "warn", Detail: "FRU не прочитался: " + err.Error()})
	} else {
		info.Product, info.Serial = strings.TrimSpace(fru.Product), strings.TrimSpace(fru.Serial)
		d := strings.TrimSpace(strings.Join([]string{info.Product, fru.Board}, " "))
		if info.Serial != "" {
			d += ", сер. № " + info.Serial
		}
		step(app.CheckStep{Key: "board", State: "ok", Detail: strings.TrimSpace(d), Value: "FRU"})
	}

	step(app.CheckStep{Key: "clock", State: "run"})
	if cl, err := c.Clock(ctx); err != nil {
		step(app.CheckStep{Key: "clock", State: "warn", Detail: "часы не прочитались"})
	} else {
		step(clockStep(cl.Time.Sub(time.Now().UTC())))
	}
	return info, nil
}

// clockStep: целые часы — BMC живёт в своём поясе, журнал панель поправит; иначе — уход часов.
func clockStep(d time.Duration) app.CheckStep {
	h := math.Round(d.Hours())
	rest := d - time.Duration(h)*time.Hour
	if rest < 0 {
		rest = -rest
	}
	switch {
	case h == 0 && rest < 2*time.Minute:
		return app.CheckStep{Key: "clock", State: "ok", Detail: "идут вровень с панелью", Value: fmt.Sprintf("%+.0f с", d.Seconds())}
	case rest < 2*time.Minute:
		return app.CheckStep{Key: "clock", State: "warn", Detail: fmt.Sprintf("BMC живёт в поясе UTC%+.0f: время в журнале панель поправит сама", h), Value: fmt.Sprintf("UTC%+.0f", h)}
	default:
		return app.CheckStep{Key: "clock", State: "warn", Detail: "часы BMC ушли: включите NTP в «Сеть и время»", Value: fmt.Sprintf("%+.0f мин", d.Minutes())}
	}
}

func (s *realSetup) ApplyBMC(host, user, pass string, info app.SetupBMC) error {
	if err := s.creds.set(user, pass); err != nil {
		return err
	}
	s.loc.adopt(host, info.MAC, info.Serial)
	return nil
}

// fakeSetup — мастер на заглушке: поиск и проверка идут на глазах, но без сети.
// Пароль «wrong» проверку роняет, чтобы было видно ошибку.
type fakeSetup struct {
	cfg   config.Config
	creds *creds
}

func (s *fakeSetup) Subnets() []string { return s.cfg.BMCSubnets }

// BMCConfigured: заглушка с паролем панели в окружении (обычный запуск для разработки) сразу «настроена»;
// без него мастер проходится целиком.
func (s *fakeSetup) BMCConfigured() bool {
	return s.creds.configured() || s.cfg.PanelPass != "" || s.cfg.PanelHash != ""
}

func (s *fakeSetup) Scan(ctx context.Context, progress func(done, total int), found func(app.SetupCandidate)) error {
	const total = 508
	for i := 0; i <= total; i += 4 {
		select {
		case <-ctx.Done():
			return ctx.Err()
		case <-time.After(40 * time.Millisecond):
		}
		progress(min(i, total), total)
		switch i {
		case 104:
			found(app.SetupCandidate{IP: "192.0.2.107", Title: "Megarac SP", Vendor: "AMI MegaRAC", Web: true, KVM: true, MS: 2})
		case 248:
			found(app.SetupCandidate{IP: "192.0.2.61", Title: "заглушка", Vendor: "Supermicro", Web: true, MS: 5})
		}
	}
	progress(total, total)
	return nil
}

func (s *fakeSetup) Check(ctx context.Context, host, user, pass string, step func(app.CheckStep)) (app.SetupBMC, error) {
	info := app.SetupBMC{MAC: "00:00:5E:00:53:01", Product: "ThinkServer RD450x", Serial: "AB12CD34"}
	wait := func() { time.Sleep(700 * time.Millisecond) }
	step(app.CheckStep{Key: "net", State: "run"})
	wait()
	step(app.CheckStep{Key: "net", State: "ok", Value: "2 мс"})
	step(app.CheckStep{Key: "ipmi", State: "run"})
	wait()
	if pass == "wrong" {
		step(app.CheckStep{Key: "ipmi", State: "fail", Detail: "BMC не принял учётку: проверьте имя и пароль"})
		return info, fmt.Errorf("BMC не принял учётку")
	}
	step(app.CheckStep{Key: "ipmi", State: "ok", Detail: "вход и права администратора, MAC " + info.MAC, Value: "lanplus"})
	step(app.CheckStep{Key: "web", State: "run"})
	wait()
	step(app.CheckStep{Key: "web", State: "ok", Detail: "вход по той же учётке, администратор"})
	step(app.CheckStep{Key: "board", State: "run"})
	wait()
	step(app.CheckStep{Key: "board", State: "ok", Detail: "Lenovo ThinkServer RD450x, сер. № AB12CD34", Value: "FRU"})
	step(app.CheckStep{Key: "clock", State: "run"})
	wait()
	step(clockStep(4*time.Hour + 2*time.Second))
	return info, nil
}

func (s *fakeSetup) ApplyBMC(host, user, pass string, info app.SetupBMC) error {
	return s.creds.set(user, pass)
}
