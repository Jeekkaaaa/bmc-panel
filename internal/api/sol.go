package api

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/coder/websocket"

	"bmc-panel/internal/app"
)

// handleSOL связывает WebSocket браузера с консолью SOL. Код 4409 — консоль занята.
func (s *Server) handleSOL(w http.ResponseWriter, r *http.Request) {
	user := s.sessionUser(r)
	if user == "" {
		writeError(w, http.StatusUnauthorized, "нужно войти")
		return
	}
	// Accept сам сверяет Origin с Host и отказывает чужим страницам.
	conn, err := websocket.Accept(w, r, nil)
	if err != nil {
		return
	}
	defer conn.CloseNow()
	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()

	sol, err := s.panel.OpenSOL(ctx, user)
	if errors.Is(err, app.ErrSOLBusy) {
		conn.Close(4409, tr(r, "консоль уже открыта"))
		return
	}
	if err != nil {
		conn.Close(websocket.StatusInternalError, truncate(err.Error(), 120))
		return
	}
	defer sol.Close()

	go func() {
		defer cancel()
		buf := make([]byte, 4096)
		for {
			n, err := sol.Read(buf)
			if n > 0 {
				if werr := conn.Write(ctx, websocket.MessageBinary, buf[:n]); werr != nil {
					return
				}
			}
			if err != nil {
				conn.Close(websocket.StatusNormalClosure, tr(r, "консоль закрыта"))
				return
			}
		}
	}()
	for {
		_, data, err := conn.Read(ctx)
		if err != nil {
			return
		}
		if _, err := sol.Write(data); err != nil {
			return
		}
	}
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return strings.ToValidUTF8(s[:n], "")
}
