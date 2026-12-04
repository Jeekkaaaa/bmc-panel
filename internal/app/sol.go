package app

import (
	"context"
	"io"
	"sync"
)

// ErrSOLBusy — консоль уже открыта: у BMC один сеанс SOL.
var ErrSOLBusy = ErrConflict{"консоль уже открыта в другой вкладке"}

// OpenSOL открывает консоль. Освобождение — через Close у потока.
func (p *Panel) OpenSOL(ctx context.Context, user string) (io.ReadWriteCloser, error) {
	p.solMu.Lock()
	if p.solBusy {
		p.solMu.Unlock()
		return nil, ErrSOLBusy
	}
	p.solBusy = true
	p.solMu.Unlock()
	var s io.ReadWriteCloser
	err := p.audit(user, "sol.open", nil, func() error {
		var err error
		s, err = p.bmc.SOL(ctx)
		return err
	})
	if err != nil {
		p.release()
		return nil, err
	}
	return &solHandle{ReadWriteCloser: s, release: p.release}, nil
}

func (p *Panel) release() {
	p.solMu.Lock()
	p.solBusy = false
	p.solMu.Unlock()
}

type solHandle struct {
	io.ReadWriteCloser
	release func()
	once    sync.Once
}

func (h *solHandle) Close() error {
	var err error
	h.once.Do(func() {
		err = h.ReadWriteCloser.Close()
		h.release()
	})
	return err
}
