package app

import (
	"context"
	"encoding/json"
	"fmt"
	"time"

	"bmc-panel/internal/bmc"
	"bmc-panel/internal/domain"
)

// ErrConflict — действие запрещено правилами панели (409).
type ErrConflict struct{ Msg string }

func (e ErrConflict) Error() string { return e.Msg }

// ErrInput — неверный ввод (400).
type ErrInput struct{ Msg string }

func (e ErrInput) Error() string { return e.Msg }

func (p *Panel) Power(ctx context.Context, user string, a bmc.PowerAction, confirm string) error {
	if err := domain.CheckPowerConfirm(a, confirm, p.ServerName()); err != nil {
		return ErrInput{err.Error()}
	}
	ctx, cancel := ctxShort(ctx)
	defer cancel()
	err := p.audit(user, "power."+string(a), nil, func() error { return p.bmc.Power(ctx, a) })
	if err == nil {
		go p.poll(context.Background())
	}
	return err
}

func (p *Panel) Identify(ctx context.Context, user string, seconds int) error {
	if seconds < 0 || seconds > 255 {
		return ErrInput{"маяк: от 0 до 255 секунд"}
	}
	return p.audit(user, "identify", map[string]int{"seconds": seconds}, func() error { return p.bmc.Identify(ctx, seconds) })
}

func (p *Panel) SetPolicy(ctx context.Context, user, policy string) error {
	err := p.audit(user, "policy", map[string]string{"policy": policy}, func() error { return p.bmc.SetPolicy(ctx, policy) })
	if err == nil {
		go p.poll(context.Background())
	}
	return err
}

func (p *Panel) Boot(ctx context.Context) (bmc.BootConfig, error) { return p.bmc.Boot(ctx) }

func (p *Panel) SetBoot(ctx context.Context, user string, b bmc.BootConfig) error {
	return p.audit(user, "boot", b, func() error { return p.bmc.SetBoot(ctx, b) })
}

func (p *Panel) SetThresholds(ctx context.Context, user, name string, t bmc.Thresholds) error {
	known := false
	for _, s := range p.Sensors() {
		known = known || s.Name == name
	}
	if !known {
		return ErrInput{fmt.Sprintf("нет датчика %q", name)}
	}
	p.mu.RLock()
	raw := p.raw
	p.mu.RUnlock()
	p.noteBaselines(raw) // пороги до правки — исходные, если опрос их ещё не запомнил
	ctx, cancel := ctxShort(ctx)
	defer cancel()
	err := p.audit(user, "sensor.thresholds", map[string]any{"name": name, "thresholds": t},
		func() error { return p.bmc.SetThresholds(ctx, name, t) })
	if err == nil {
		p.applyThresholds(name, t)
		go p.poll(context.Background())
	}
	return err
}

// applyThresholds сразу ставит записанные пороги в память панели: страница перечитывает датчики
// сразу после записи, а фоновый опрос заканчивается позже. Округление BMC опрос потом уточнит.
func (p *Panel) applyThresholds(name string, t bmc.Thresholds) {
	p.mu.Lock()
	defer p.mu.Unlock()
	raw := make([]bmc.Sensor, len(p.raw))
	copy(raw, p.raw)
	for i := range raw {
		if raw[i].Name == name {
			raw[i].Thresholds = t
		}
	}
	p.raw = raw
}

func (p *Panel) SetHidden(user, name string, hidden bool) error {
	return p.audit(user, "sensor.hidden", map[string]any{"name": name, "hidden": hidden},
		func() error { return p.store.SetHidden(name, hidden) })
}

type EventsView struct {
	OffsetMin int            `json:"offsetMin"` // на сколько поправлено время записей (пояс BMC)
	Used      int            `json:"used"`
	Capacity  int            `json:"capacity"`
	Items     []domain.Event `json:"items"`
}

func (p *Panel) Events(ctx context.Context) (EventsView, error) {
	list, info, err := p.bmc.Events(ctx)
	if err != nil {
		return EventsView{}, err
	}
	if _, err := p.clock(ctx); err != nil {
		p.log.Warn("часы BMC", "err", err)
	}
	p.mu.RLock()
	off := p.offset
	p.mu.RUnlock()
	return EventsView{Used: info.Entries, Capacity: info.Capacity, OffsetMin: int(off.Minutes()), Items: domain.ClassifyEvents(shiftEvents(list, off), p.atx(), p.emptyFans())}, nil
}

// ClearEvents сохраняет копию журнала в панели и только потом чистит BMC.
func (p *Panel) ClearEvents(ctx context.Context, user string) error {
	list, _, err := p.bmc.Events(ctx)
	if err != nil {
		return err
	}
	b, _ := json.Marshal(list)
	if err := p.store.AddSELBackup(user, string(b)); err != nil {
		return fmt.Errorf("копия журнала не сохранилась, журнал не тронут: %w", err)
	}
	return p.audit(user, "sel.clear", map[string]int{"entries": len(list)}, func() error { return p.bmc.ClearEvents(ctx) })
}

func (p *Panel) ResetBMC(ctx context.Context, user string) error {
	// журнал входов BMC держит в памяти: перед перезапуском забираем его, иначе он пропадёт
	if err := p.syncBMCLog(ctx); err != nil {
		p.log.Warn("журнал входов перед перезапуском BMC", "err", err)
	}
	return p.audit(user, "bmc.reset", nil, func() error { return p.bmc.ResetBMC(ctx) })
}

// shiftEvents переводит время записей из пояса BMC в UTC.
func shiftEvents(list []bmc.Event, off time.Duration) []bmc.Event {
	if off == 0 {
		return list
	}
	out := make([]bmc.Event, len(list))
	for i, e := range list {
		if !e.Time.IsZero() {
			e.Time = e.Time.Add(-off)
		}
		out[i] = e
	}
	return out
}
