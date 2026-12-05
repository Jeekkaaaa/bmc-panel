package kvm

// Caps Lock на экране KVM. Регистр букв задаёт клавиатура человека: с его Caps Lock браузер шлёт
// заглавные, без него — строчные. Поэтому Caps Lock должен быть выключен и на виртуальном экране
// панели, и на сервере, иначе регистр применяется дважды:
//   - x11vnc запускается с -skip_lockkeys: нажатие Caps Lock в браузере не доходит ни до экрана,
//     ни до сервера (иначе оно переключало Caps Lock и у человека, и на сервере);
//   - JViewer повторяет у себя индикаторы сервера: когда на сервере горит Caps Lock, он нажимает
//     Caps Lock на экране панели (onKeybdLED, java.awt.Robot). С Caps Lock на экране JViewer
//     получает «A» без Shift и букву теряет — проходили только цифры. Увидев так включённый Lock,
//     панель сама нажимает Caps Lock: JViewer передаёт нажатие серверу, и Caps Lock гаснет и там,
//     и на экране. Если нажатие не помогло, Lock на экране снимается запросом XKB, без клавиши.

import (
	"encoding/binary"
	"errors"
	"time"
)

const (
	xkbUseCoreKbd = 0x100
	lockMask      = 1 << 1
)

// xkbOpcode включает расширение XKEYBOARD и возвращает его номер запроса.
func (x *xconn) xkbOpcode() (byte, error) {
	name := "XKEYBOARD"
	req := make([]byte, 8+len(name)+(4-len(name)%4)%4)
	req[0] = 98 // QueryExtension
	binary.LittleEndian.PutUint16(req[2:], uint16(len(req)/4))
	binary.LittleEndian.PutUint16(req[4:], uint16(len(name)))
	copy(req[8:], name)
	if _, err := x.c.Write(req); err != nil {
		return 0, err
	}
	b, err := x.reply()
	if err != nil {
		return 0, err
	}
	if b[8] == 0 {
		return 0, errors.New("в X-сервере нет XKEYBOARD")
	}
	op := b[9]
	// XkbUseExtension 1.0: без него остальные запросы XKB сервер отвергает.
	use := []byte{op, 0, 2, 0, 1, 0, 0, 0}
	if _, err := x.c.Write(use); err != nil {
		return 0, err
	}
	if b, err = x.reply(); err != nil {
		return 0, err
	}
	if b[1] == 0 {
		return 0, errors.New("X-сервер не принял XKB 1.0")
	}
	return op, nil
}

// lockedMods — зафиксированные модификаторы клавиатуры (XkbGetState).
func (x *xconn) lockedMods(op byte) (byte, error) {
	req := []byte{op, 4, 2, 0, 0, 0, 0, 0}
	binary.LittleEndian.PutUint16(req[4:], xkbUseCoreKbd)
	if _, err := x.c.Write(req); err != nil {
		return 0, err
	}
	b, err := x.reply()
	if err != nil {
		return 0, err
	}
	return b[11], nil
}

// unlockMods снимает фиксацию модификаторов mask (XkbLatchLockState) и ждёт, что сервер её принял.
func (x *xconn) unlockMods(op, mask byte) error {
	req := make([]byte, 16)
	req[0], req[1] = op, 5
	binary.LittleEndian.PutUint16(req[2:], 4)
	binary.LittleEndian.PutUint16(req[4:], xkbUseCoreKbd)
	req[6] = mask // affectModLocks
	req[7] = 0    // modLocks: снять
	if _, err := x.c.Write(req); err != nil {
		return err
	}
	if _, err := x.c.Write([]byte{43, 0, 1, 0}); err != nil { // GetInputFocus: дождаться обработки
		return err
	}
	_, err := x.reply()
	return err
}

// capsOn — включён ли Caps Lock на экране display.
func capsOn(display int) (bool, error) {
	x, err := xdial(display)
	if err != nil {
		return false, err
	}
	defer x.Close()
	op, err := x.xkbOpcode()
	if err != nil {
		return false, err
	}
	locked, err := x.lockedMods(op)
	return locked&lockMask != 0, err
}

// capsOff снимает Caps Lock на экране display, если он включён. changed — пришлось снимать.
func capsOff(display int) (changed bool, err error) {
	x, err := xdial(display)
	if err != nil {
		return false, err
	}
	defer x.Close()
	op, err := x.xkbOpcode()
	if err != nil {
		return false, err
	}
	locked, err := x.lockedMods(op)
	if err != nil || locked&lockMask == 0 {
		return false, err
	}
	return true, x.unlockMods(op, lockMask)
}

const (
	capsEvery  = 300 * time.Millisecond // как часто смотреть на Caps Lock: включённый, он съедает буквы
	capsSettle = 500 * time.Millisecond // JViewer нажимает Lock со слушателем клавиш выключенным: даём ему закончить
)

// capsKeeper гасит Caps Lock, включённый на экране. step вызывается раз в capsEvery.
type capsKeeper struct {
	display int
	press   func() error // нажать Caps Lock на экране так, чтобы JViewer передал его серверу
	seen    time.Time    // когда впервые увидели Lock включённым; нулевое — выключен
}

// step возвращает, что сделал: "" — ничего, "press" — нажал Caps Lock, "xkb" — снял Lock запросом XKB.
func (k *capsKeeper) step(now time.Time) string {
	on, err := capsOn(k.display)
	if err != nil || !on {
		k.seen = time.Time{}
		return ""
	}
	if k.seen.IsZero() {
		k.seen = now
		return ""
	}
	if now.Sub(k.seen) < capsSettle {
		return ""
	}
	k.seen = time.Time{}
	if k.press() == nil {
		if on, err := capsOn(k.display); err == nil && !on {
			return "press"
		}
	}
	_, _ = capsOff(k.display)
	return "xkb"
}

// capsLoop держит Caps Lock выключенным, пока жив запуск gen.
func (s *Stack) capsLoop(gen int, env []string) {
	k := &capsKeeper{display: s.cfg.Display, press: func() error {
		_, err := run(env, "xdotool", "key", "Caps_Lock")
		return err
	}}
	for {
		s.mu.Lock()
		alive := s.gen == gen && s.running
		s.mu.Unlock()
		if !alive {
			return
		}
		k.step(time.Now())
		time.Sleep(capsEvery)
	}
}
