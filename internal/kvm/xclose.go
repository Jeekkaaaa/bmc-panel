package kvm

// Вежливое закрытие окна JViewer: клиент X11 на несколько запросов, без внешних библиотек.
// Окну шлём WM_DELETE_WINDOW, как кнопка «закрыть» в оконном менеджере. JViewer в ответ
// останавливает передачу видео на BMC (OnVideoStopRedirection) и только потом выходит;
// SIGTERM этот шаг пропускает, и сеанс остаётся висеть на BMC.

import (
	"encoding/binary"
	"errors"
	"fmt"
	"io"
	"net"
	"time"
)

type xconn struct {
	c net.Conn
}

func xdial(display int) (*xconn, error) {
	path := fmt.Sprintf("/tmp/.X11-unix/X%d", display)
	c, err := net.DialTimeout("unix", path, 2*time.Second)
	if err != nil {
		return nil, err
	}
	_ = c.SetDeadline(time.Now().Add(3 * time.Second))
	// Установка связи: порядок байтов 'l', версия 11.0, без авторизации (Xvfb панели без -auth).
	req := []byte{'l', 0, 11, 0, 0, 0, 0, 0, 0, 0, 0, 0}
	if _, err := c.Write(req); err != nil {
		c.Close()
		return nil, err
	}
	head := make([]byte, 8)
	if _, err := io.ReadFull(c, head); err != nil {
		c.Close()
		return nil, err
	}
	rest := make([]byte, int(binary.LittleEndian.Uint16(head[6:]))*4)
	if _, err := io.ReadFull(c, rest); err != nil {
		c.Close()
		return nil, err
	}
	if head[0] != 1 {
		c.Close()
		return nil, errors.New("X-сервер отказал в подключении")
	}
	return &xconn{c: c}, nil
}

func (x *xconn) Close() { x.c.Close() }

// xready — X-сервер на экране display уже принимает подключения. Файл сокета Xvfb создаёт
// раньше, чем готов: клиент, запущенный сразу, падает с «Can't open display».
func xready(display int) bool {
	x, err := xdial(display)
	if err != nil {
		return false
	}
	x.Close()
	return true
}

// reply читает ответ на запрос; ошибка X приходит пакетом с первым байтом 0.
func (x *xconn) reply() ([]byte, error) {
	b := make([]byte, 32)
	if _, err := io.ReadFull(x.c, b); err != nil {
		return nil, err
	}
	if b[0] == 0 {
		return nil, fmt.Errorf("ошибка X %d", b[1])
	}
	if extra := binary.LittleEndian.Uint32(b[4:]); b[0] == 1 && extra > 0 {
		more := make([]byte, extra*4)
		if _, err := io.ReadFull(x.c, more); err != nil {
			return nil, err
		}
		b = append(b, more...)
	}
	return b, nil
}

func (x *xconn) atom(name string) (uint32, error) {
	n := len(name)
	pad := (4 - n%4) % 4
	req := make([]byte, 8+n+pad)
	req[0] = 16 // InternAtom, only-if-exists = 0
	binary.LittleEndian.PutUint16(req[2:], uint16(len(req)/4))
	binary.LittleEndian.PutUint16(req[4:], uint16(n))
	copy(req[8:], name)
	if _, err := x.c.Write(req); err != nil {
		return 0, err
	}
	b, err := x.reply()
	if err != nil {
		return 0, err
	}
	return binary.LittleEndian.Uint32(b[8:]), nil
}

// deleteWindow шлёт окну ClientMessage WM_PROTOCOLS / WM_DELETE_WINDOW и ждёт, что сервер его принял.
func (x *xconn) deleteWindow(win, protocols, del uint32) error {
	req := make([]byte, 44)
	req[0] = 25 // SendEvent, propagate = 0
	binary.LittleEndian.PutUint16(req[2:], 11)
	binary.LittleEndian.PutUint32(req[4:], win)
	// маска событий 0: событие получает тот, кто создал окно
	ev := req[12:]
	ev[0] = 33 // ClientMessage
	ev[1] = 32 // формат: 32-битные данные
	binary.LittleEndian.PutUint32(ev[4:], win)
	binary.LittleEndian.PutUint32(ev[8:], protocols)
	binary.LittleEndian.PutUint32(ev[12:], del)
	if _, err := x.c.Write(req); err != nil {
		return err
	}
	// GetInputFocus — пустой запрос с ответом: дошли до него, значит SendEvent обработан без ошибки.
	if _, err := x.c.Write([]byte{43, 0, 1, 0}); err != nil {
		return err
	}
	_, err := x.reply()
	return err
}

// closeWindows просит закрыться окна с данными номерами на экране display.
func closeWindows(display int, wins []uint32) error {
	if len(wins) == 0 {
		return errors.New("окно не найдено")
	}
	x, err := xdial(display)
	if err != nil {
		return err
	}
	defer x.Close()
	protocols, err := x.atom("WM_PROTOCOLS")
	if err != nil {
		return err
	}
	del, err := x.atom("WM_DELETE_WINDOW")
	if err != nil {
		return err
	}
	for _, w := range wins {
		if err := x.deleteWindow(w, protocols, del); err != nil {
			return err
		}
	}
	return nil
}
