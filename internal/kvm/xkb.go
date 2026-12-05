package kvm

// Caps Lock на виртуальном экране. JViewer повторяет у себя индикаторы сервера: когда на сервере
// горит Caps Lock, он нажимает Caps Lock на экране панели (onKeybdLED, java.awt.Robot). С включённым
// Caps Lock JViewer получает букву «A» без Shift и не находит её в своей таблице клавиш: буквы
// пропадают, проходят только цифры. Поэтому панель снимает Lock на экране сама, запросом XKB, без
// нажатия клавиши: JViewer ничего не получает, Caps Lock на сервере остаётся как был, регистр букв
// применяет сервер, как с обычной клавиатурой.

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

// capsEvery — как часто проверять Caps Lock: включённый, он съедает буквы, поэтому чаще, чем fitLoop.
const capsEvery = 300 * time.Millisecond

// capsLoop держит Caps Lock на экране выключенным, пока жив запуск gen.
func (s *Stack) capsLoop(gen int) {
	for {
		s.mu.Lock()
		alive := s.gen == gen && s.running
		s.mu.Unlock()
		if !alive {
			return
		}
		_, _ = capsOff(s.cfg.Display) // экран ещё не поднялся или уже закрыт — попробуем на следующем круге
		time.Sleep(capsEvery)
	}
}
