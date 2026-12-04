package fake

import (
	"context"
	"fmt"
	"io"
	"time"

	"bmc-panel/internal/bmc"
)

func (c *Client) Chassis(ctx context.Context) (bmc.Chassis, error) {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.chassis, nil
}

func (c *Client) Power(ctx context.Context, a bmc.PowerAction) error {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	switch a {
	case bmc.PowerOn:
		if !c.chassis.PowerOn {
			c.chassis.PowerOn = true
			c.addEvent("Power Unit SYS PWR Status", "Power off/down", false)
		}
	case bmc.PowerSoft, bmc.PowerOff:
		if c.chassis.PowerOn {
			c.chassis.PowerOn = false
			c.addEvent("Power Unit SYS PWR Status", "Power off/down", true)
		}
	case bmc.PowerReset, bmc.PowerCycle:
		if !c.chassis.PowerOn {
			return fmt.Errorf("сервер выключен")
		}
		c.addEvent("Power Unit SYS PWR Status", "Power off/down", true)
		c.addEvent("Power Unit SYS PWR Status", "Power off/down", false)
	default:
		return fmt.Errorf("неизвестное действие %q", a)
	}
	c.chassis.LastEvent = "command"
	return nil
}

func (c *Client) Identify(ctx context.Context, seconds int) error { c.wait(); return nil }

func (c *Client) SetPolicy(ctx context.Context, policy string) error {
	c.wait()
	switch policy {
	case "always-on", "previous", "always-off":
	default:
		return fmt.Errorf("неизвестная политика %q", policy)
	}
	c.mu.Lock()
	c.chassis.Policy = policy
	c.mu.Unlock()
	return nil
}

func (c *Client) Sensors(ctx context.Context) ([]bmc.Sensor, error) {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.readings(time.Now()), nil
}

func (c *Client) SetThresholds(ctx context.Context, name string, t bmc.Thresholds) error {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	for _, s := range specs {
		if s.name == name {
			c.thresh[name] = t
			return nil
		}
	}
	return fmt.Errorf("нет датчика %q", name)
}

func (c *Client) Events(ctx context.Context) ([]bmc.Event, bmc.SELInfo, error) {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	return append([]bmc.Event(nil), c.events...), bmc.SELInfo{Entries: len(c.events), Capacity: 3640}, nil
}

func (c *Client) ClearEvents(ctx context.Context) error {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	c.events = nil
	c.addEvent("Event Logging Disabled SEL Sensor", "Log area reset/cleared", true)
	return nil
}

func (c *Client) Boot(ctx context.Context) (bmc.BootConfig, error) {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.boot, nil
}

func (c *Client) SetBoot(ctx context.Context, b bmc.BootConfig) error {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	c.boot = b
	return nil
}

func (c *Client) Lan(ctx context.Context) (bmc.LanConfig, error) {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.lan, nil
}

func (c *Client) SetLan(ctx context.Context, l bmc.LanConfig) error {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	l.MAC, l.Channel = c.lan.MAC, c.lan.Channel
	if l.Source == "dhcp" {
		l.IP, l.Mask, l.Gateway = c.lan.IP, c.lan.Mask, c.lan.Gateway
	}
	c.lan = l
	return nil
}

func (c *Client) Users(ctx context.Context) ([]bmc.User, error) {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	return append([]bmc.User(nil), c.users...), nil
}

func (c *Client) SetUser(ctx context.Context, id int, ch bmc.UserChange) error {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	if id < 1 || id > len(c.users) {
		return fmt.Errorf("нет учётки %d", id)
	}
	u := &c.users[id-1]
	if ch.Name != nil {
		u.Name = *ch.Name
	}
	if ch.Enabled != nil {
		u.Enabled = *ch.Enabled
	}
	if ch.Privilege != nil {
		u.Privilege = *ch.Privilege
		u.IPMI = *ch.Privilege != "no access"
	}
	return nil
}

func (c *Client) Services(ctx context.Context) ([]bmc.Service, error) {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	return append([]bmc.Service(nil), c.services...), nil
}

func (c *Client) SetService(ctx context.Context, s bmc.Service) error {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	for i := range c.services {
		if c.services[i].ID == s.ID {
			c.services[i].Enabled = s.Enabled
			if c.services[i].Timeout >= 0 && s.Timeout > 0 {
				c.services[i].Timeout = s.Timeout
			}
			return nil
		}
	}
	return fmt.Errorf("нет службы %d", s.ID)
}

// AuditLog — несколько входов за последний час. Время, как у настоящего BMC, местное (GMT+4, см. Clock).
func (c *Client) AuditLog(ctx context.Context) ([]string, error) {
	c.wait()
	now := time.Now().UTC().Add(4 * time.Hour).Truncate(time.Minute)
	line := func(ago time.Duration, msg string) string {
		return now.Add(-ago).Format("Jan _2 15:04:05") + " AB12CD34 lighttpd[4956]: [4956 INFO]" + msg
	}
	return []string{
		line(55*time.Minute, "https Login from IP:192.0.2.92 user:bmcadmin"),
		line(50*time.Minute, "HTTPS logout from IP:192.0.2.92 user:bmcadmin"),
		line(30*time.Minute, "https Login Failed from IP:192.0.2.92 user:admin"),
		line(20*time.Minute, "sshd Login from IP:192.0.2.222 user:bmcadmin"),
		line(10*time.Minute, "SSHD session timeout from IP:192.0.2.222 user:bmcadmin"),
	}, nil
}

func (c *Client) NTP(ctx context.Context) (bmc.NTP, error) {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.ntp, nil
}

func (c *Client) SetNTP(ctx context.Context, n bmc.NTP) error {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	c.ntp = n
	return nil
}

func (c *Client) Clock(ctx context.Context) (bmc.Clock, error) {
	// Как настоящий BMC: местное время GMT+4 и пара секунд расхождения.
	return bmc.Clock{Time: time.Now().UTC().Add(4*time.Hour + 2*time.Second)}, nil
}

func (c *Client) Inventory(ctx context.Context) (bmc.Inventory, error) {
	c.wait()
	return inventory(), nil
}

func (c *Client) ResetBMC(ctx context.Context) error { c.wait(); return nil }

// KVM: у заглушки нет клиента, панель покажет тестовое окно.
func (c *Client) KVM(ctx context.Context) (bmc.KVMLaunch, error) {
	c.wait()
	return bmc.KVMLaunch{}, nil
}

// SOL отвечает эхом и приглашением входа, как консоль Proxmox.
func (c *Client) SOL(ctx context.Context) (io.ReadWriteCloser, error) {
	r, w := io.Pipe()
	s := &solEcho{r: r, w: w}
	go func() {
		_, _ = w.Write([]byte("\r\n[заглушка BMC] Debian GNU/Linux 13 proxmox ttyS0\r\n\r\nproxmox login: "))
	}()
	return s, nil
}

type solEcho struct {
	r *io.PipeReader
	w *io.PipeWriter
}

func (s *solEcho) Read(p []byte) (int, error) { return s.r.Read(p) }
func (s *solEcho) Write(p []byte) (int, error) {
	out := make([]byte, 0, len(p)*2)
	for _, b := range p {
		if b == '\r' {
			out = append(out, '\r', '\n')
			continue
		}
		out = append(out, b)
	}
	go func() { _, _ = s.w.Write(out) }()
	return len(p), nil
}
func (s *solEcho) Close() error { _ = s.w.Close(); return s.r.Close() }
