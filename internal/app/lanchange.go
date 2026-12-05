package app

import (
	"context"
	"errors"
	"fmt"
	"time"

	"bmc-panel/internal/bmc"
)

// lanWindow — сколько ждать подтверждения новой сети, прежде чем вернуть старую.
const lanWindow = 2 * time.Minute

// Состояния смены сети.
const (
	LanChecking  = "checking"  // ищем BMC по новому адресу
	LanWaiting   = "waiting"   // BMC найден, ждём подтверждения
	LanReverting = "reverting" // возвращаем старые настройки
	LanConfirmed = "confirmed" // подтверждено
	LanReverted  = "reverted"  // вернули старые настройки
	LanFailed    = "failed"    // вернуть не получилось
)

// LanChange — идущая или последняя смена сети BMC.
type LanChange struct {
	State    string        `json:"state"`
	Old      bmc.LanConfig `json:"old"`
	New      bmc.LanConfig `json:"new"`
	Host     string        `json:"host"`     // где BMC найден после смены
	Deadline time.Time     `json:"deadline"` // до какого времени нужно подтвердить
	Message  string        `json:"message"`
}

func (c *LanChange) open() bool { return c != nil && (c.State == LanChecking || c.State == LanWaiting) }

// LanChangeStatus — копия текущей смены сети; nil — смен не было.
func (p *Panel) LanChangeStatus() *LanChange {
	p.lanMu.Lock()
	defer p.lanMu.Unlock()
	if p.lan == nil {
		return nil
	}
	c := *p.lan
	return &c
}

// SetLan меняет сеть BMC. Старые настройки запоминаются: если за lanWindow смену не подтвердить,
// панель вернёт их сама. Вернуть получится, только если BMC найдётся по новому адресу.
func (p *Panel) SetLan(ctx context.Context, user string, l bmc.LanConfig) error {
	p.lanMu.Lock()
	if p.lan.open() {
		p.lanMu.Unlock()
		return ErrConflict{"прошлая смена сети ещё не подтверждена"}
	}
	p.lanMu.Unlock()

	ctx, cancel := ctxShort(ctx)
	defer cancel()
	old, err := p.bmc.Lan(ctx)
	if err != nil {
		return err
	}
	err = p.audit(user, "network.lan", l, func() error {
		p.lanInfo.drop()
		if err := p.bmc.SetLan(ctx, l); err != nil && !errors.Is(err, bmc.ErrLanMaybeApplied) {
			return err
		}
		return nil
	})
	if err != nil {
		return err
	}
	c := &LanChange{State: LanChecking, Old: old, New: l, Deadline: time.Now().Add(p.lanWindow())}
	p.lanMu.Lock()
	p.lan = c
	p.lanGen++
	gen := p.lanGen
	p.lanMu.Unlock()
	go p.watchLan(gen)
	return nil
}

func (p *Panel) lanWindow() time.Duration {
	if p.lanWait > 0 {
		return p.lanWait
	}
	return lanWindow
}

// locate ищет BMC после смены сети. На заглушке искать нечего: адрес не меняется.
func (p *Panel) locate(ctx context.Context) (string, error) {
	if p.opt.Rediscover == nil {
		return p.opt.Host(), nil
	}
	return p.opt.Rediscover(ctx)
}

// watchLan ищет BMC по новому адресу, пока не подтвердят или не выйдет время, и тогда откатывает.
func (p *Panel) watchLan(gen int) {
	for {
		p.lanMu.Lock()
		c := p.lan
		if p.lanGen != gen || !c.open() {
			p.lanMu.Unlock()
			return
		}
		deadline, found := c.Deadline, c.State == LanWaiting
		p.lanMu.Unlock()

		if time.Now().After(deadline) {
			p.revertLan(gen, "панель", "смену не подтвердили за 2 минуты")
			return
		}
		if !found {
			ctx, cancel := context.WithTimeout(context.Background(), 60*time.Second)
			host, err := p.locate(ctx)
			cancel()
			p.lanMu.Lock()
			if p.lanGen == gen && p.lan.State == LanChecking && err == nil {
				p.lan.State, p.lan.Host, p.lan.Message = LanWaiting, host, ""
			} else if p.lanGen == gen && err != nil {
				p.lan.Message = "BMC пока не найден по новым настройкам"
			}
			p.lanMu.Unlock()
		}
		select {
		case <-p.lanKick:
		case <-time.After(min(5*time.Second, time.Until(deadline)+10*time.Millisecond)):
		}
	}
}

// ConfirmLan оставляет новые настройки. Подтвердить можно, только когда BMC найден по ним.
func (p *Panel) ConfirmLan(user string) error {
	p.lanMu.Lock()
	defer p.lanMu.Unlock()
	switch {
	case !p.lan.open():
		return ErrConflict{"нет смены сети, которую нужно подтвердить"}
	case p.lan.State != LanWaiting:
		return ErrConflict{"BMC ещё не найден по новым настройкам: подтверждать пока нечего"}
	}
	p.lan.State, p.lan.Message = LanConfirmed, "новые настройки оставлены"
	return p.audit(user, "network.lan.confirm", map[string]string{"host": p.lan.Host}, func() error { return nil })
}

// RevertLan возвращает старые настройки сейчас, не дожидаясь конца срока.
func (p *Panel) RevertLan(user string) error {
	p.lanMu.Lock()
	open, gen := p.lan.open(), p.lanGen
	p.lanMu.Unlock()
	if !open {
		return ErrConflict{"нет смены сети, которую можно вернуть"}
	}
	return p.revertLan(gen, user, "вернули вручную")
}

func (p *Panel) revertLan(gen int, user, why string) error {
	p.lanMu.Lock()
	if p.lanGen != gen || !p.lan.open() {
		p.lanMu.Unlock()
		return nil
	}
	c := *p.lan
	p.lan.State, p.lan.Message = LanReverting, "возвращаем старые настройки…"
	p.lanMu.Unlock()

	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	finish := func(state, msg string) {
		p.lanMu.Lock()
		if p.lanGen == gen {
			p.lan.State, p.lan.Message = state, msg
		}
		p.lanMu.Unlock()
	}
	// без связи по новому адресу вернуть нечем: ipmitool ходит на текущий адрес BMC
	if c.Host == "" {
		if _, err := p.locate(ctx); err != nil {
			finish(LanFailed, "BMC не найден по новым настройкам, вернуть старые не получилось. Верните их в BIOS сервера или родным веб-интерфейсом BMC")
			return ErrConflict{"BMC не найден по новым настройкам, вернуть нечем"}
		}
	}
	err := p.audit(user, "network.lan.revert", map[string]any{"why": why, "lan": c.Old}, func() error {
		p.lanInfo.drop()
		if err := p.bmc.SetLan(ctx, c.Old); err != nil && !errors.Is(err, bmc.ErrLanMaybeApplied) {
			return err
		}
		return nil
	})
	if err != nil {
		finish(LanFailed, "вернуть старые настройки не получилось: "+err.Error())
		return err
	}
	if _, err := p.locate(ctx); err != nil {
		finish(LanFailed, "старые настройки отправлены, но BMC по ним пока не найден: панель продолжит искать его сама")
		return nil
	}
	finish(LanReverted, fmt.Sprintf("старые настройки возвращены (%s)", why))
	return nil
}
