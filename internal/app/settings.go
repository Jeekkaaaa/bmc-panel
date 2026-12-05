package app

import (
	"context"
	"sort"
	"time"

	"bmc-panel/internal/bmc"
	"bmc-panel/internal/domain"
)

type NetworkView struct {
	Lan      bmc.LanConfig `json:"lan"`
	NTP      bmc.NTP       `json:"ntp"`
	Clock    ClockView     `json:"clock"`
	NTPError string        `json:"ntpError"` // NTP читается через веб BMC, сеть и часы — по IPMI
}

const webTTL = 10 * time.Minute

// Network: fresh — перечитать NTP у BMC, а не из кэша.
func (p *Panel) Network(ctx context.Context, fresh bool) (NetworkView, error) {
	var v NetworkView
	var err error
	if v.Lan, err = p.lanInfo.get(lanTTL, true, func() (bmc.LanConfig, error) { return p.bmc.Lan(ctx) }); err != nil {
		return v, err
	}
	if v.Clock, err = p.clock(ctx); err != nil {
		return v, err
	}
	if v.NTP, err = p.ntp.get(webTTL, fresh, func() (bmc.NTP, error) { return p.bmc.NTP(ctx) }); err != nil {
		v.NTPError = err.Error()
	}
	return v, nil
}

// Lan — только сеть порта BMC, для обзора. Берётся из памяти: опрос датчиков занимает очередь IPMI
// почти целиком (ipmitool sensor на RD450x — 8–11 с), и свежий запрос ждал бы своей очереди.
func (p *Panel) Lan(ctx context.Context) (NetworkView, error) {
	var v NetworkView
	var err error
	v.Lan, err = p.lanInfo.get(lanTTL, false, func() (bmc.LanConfig, error) { return p.bmc.Lan(ctx) })
	return v, err
}

// lanTTL — сколько помнить сеть BMC; после смены сети и поиска BMC память сбрасывается сразу.
const lanTTL = 10 * time.Minute

func (p *Panel) SetNTP(ctx context.Context, user string, n bmc.NTP) error {
	defer p.ntp.drop()
	return p.audit(user, "network.ntp", n, func() error { return p.bmc.SetNTP(ctx, n) })
}

type ServiceView struct {
	bmc.Service
	Title       string `json:"title"`
	UsedByPanel bool   `json:"usedByPanel"`
}

func (p *Panel) Services(ctx context.Context, fresh bool) ([]ServiceView, error) {
	list, err := p.services.get(webTTL, fresh, func() ([]bmc.Service, error) { return p.bmc.Services(ctx) })
	if err != nil {
		return nil, err
	}
	out := make([]ServiceView, 0, len(list))
	for _, s := range list {
		out = append(out, ServiceView{Service: s, Title: domain.ServiceTitle(s.Name), UsedByPanel: domain.ServiceUsedByPanel(s.Name)})
	}
	return out, nil
}

func (p *Panel) SetService(ctx context.Context, user string, id int, enabled bool, timeout int) error {
	list, err := p.services.get(webTTL, false, func() ([]bmc.Service, error) { return p.bmc.Services(ctx) })
	if err != nil {
		return err
	}
	for _, s := range list {
		if s.ID != id {
			continue
		}
		if s.Name == "web" && !enabled {
			return ErrConflict{"веб-интерфейс BMC нужен панели: через него читаются состав, службы и время"}
		}
		s.Enabled, s.Timeout = enabled, timeout
		defer p.services.drop()
		return p.audit(user, "service", map[string]any{"name": s.Name, "enabled": enabled, "timeout": timeout},
			func() error { return p.bmc.SetService(ctx, s) })
	}
	return ErrInput{"нет такой службы"}
}

type UserView struct {
	bmc.User
	UsedByPanel bool `json:"usedByPanel"`
}

type UsersView struct {
	Items []UserView `json:"items"`
	Free  []int      `json:"free"`
}

func (p *Panel) Users(ctx context.Context) (UsersView, error) {
	list, err := p.bmc.Users(ctx)
	if err != nil {
		return UsersView{}, err
	}
	v := UsersView{Items: []UserView{}, Free: []int{}}
	for _, u := range list {
		// Номер 1 — безымянная учётка IPMI, её не трогаем и не предлагаем.
		if u.Name == "" {
			if u.ID > 1 {
				v.Free = append(v.Free, u.ID)
			}
			continue
		}
		v.Items = append(v.Items, UserView{User: u, UsedByPanel: u.Name == p.panelBMCUser()})
	}
	sort.Ints(v.Free)
	return v, nil
}

func (p *Panel) SetUser(ctx context.Context, user string, id int, c bmc.UserChange) error {
	if id < 2 || id > 16 {
		return ErrInput{"номер учётки: от 2 до 16"}
	}
	list, err := p.bmc.Users(ctx)
	if err != nil {
		return err
	}
	for _, u := range list {
		if u.ID != id || u.Name != p.panelBMCUser() || u.Name == "" {
			continue
		}
		if (c.Enabled != nil && !*c.Enabled) || (c.Privilege != nil && *c.Privilege != "administrator") || (c.Name != nil && *c.Name != u.Name) {
			return ErrConflict{"через эту учётку работает панель: её нельзя выключить, переименовать или понизить"}
		}
		if c.Password != nil {
			return ErrConflict{"пароль учётки панели меняется вместе с BMC_PASSWORD, иначе панель потеряет доступ"}
		}
	}
	params := map[string]any{"id": id, "name": c.Name, "enabled": c.Enabled, "privilege": c.Privilege, "password": c.Password != nil}
	return p.audit(user, "user", params, func() error { return p.bmc.SetUser(ctx, id, c) })
}

func (p *Panel) panelBMCUser() string {
	if p.opt.PanelBMCUser == nil {
		return ""
	}
	return p.opt.PanelBMCUser()
}
