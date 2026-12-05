package api

import (
	"context"
	"io"
	"net"
	"net/http"
	"strings"
	"time"

	"github.com/coder/websocket"
)

func (s *Server) routesKVM(m *http.ServeMux) {
	m.HandleFunc("GET /api/kvm", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, s.panel.KVMStatus())
	}))
	m.HandleFunc("POST /api/kvm/start", s.private(func(w http.ResponseWriter, r *http.Request) {
		ctx, cancel := context.WithTimeout(r.Context(), 2*time.Minute)
		defer cancel()
		if err := s.panel.KVMStart(ctx, userOf(r)); err != nil {
			writeResult(w, err)
			return
		}
		writeJSON(w, http.StatusOK, s.panel.KVMStatus())
	}))
	m.HandleFunc("POST /api/kvm/stop", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeResult(w, s.panel.KVMStop(userOf(r)))
	}))
	m.HandleFunc("PUT /api/kvm/chrome", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			On bool `json:"on"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, s.panel.KVMChrome(in.On))
		}
	}))
	m.HandleFunc("GET /api/kvm/vnc", s.handleVNC)

	m.HandleFunc("GET /api/media", s.private(func(w http.ResponseWriter, r *http.Request) {
		v, err := s.panel.Media()
		if err != nil {
			writeResult(w, err)
			return
		}
		writeJSON(w, http.StatusOK, v)
	}))
	m.HandleFunc("DELETE /api/media/{name}", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeResult(w, s.panel.DeleteMedia(userOf(r), r.PathValue("name")))
	}))
	// Образ идёт сырым телом. Content-Type application/octet-stream чужая страница
	// без предварительного запроса CORS не пошлёт, а CORS панель не разрешает.
	m.HandleFunc("PUT /api/media/{name}", func(w http.ResponseWriter, r *http.Request) {
		user := s.sessionUser(r)
		if user == "" {
			writeError(w, http.StatusUnauthorized, "нужно войти")
			return
		}
		if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/octet-stream") {
			writeError(w, http.StatusUnsupportedMediaType, "нужен Content-Type: application/octet-stream")
			return
		}
		body := http.MaxBytesReader(w, r.Body, 16<<30)
		writeResult(w, s.panel.UploadMedia(user, r.PathValue("name"), body))
	})
}

// handleVNC пробрасывает WebSocket браузера (noVNC) на x11vnc виртуального экрана.
func (s *Server) handleVNC(w http.ResponseWriter, r *http.Request) {
	if s.sessionUser(r) == "" {
		writeError(w, http.StatusUnauthorized, "нужно войти")
		return
	}
	addr, done, err := s.panel.KVMViewer()
	if err != nil {
		writeResult(w, err)
		return
	}
	defer done()
	conn, err := websocket.Accept(w, r, &websocket.AcceptOptions{Subprotocols: []string{"binary"}})
	if err != nil {
		return
	}
	defer conn.CloseNow()
	conn.SetReadLimit(1 << 20)
	tcp, err := net.DialTimeout("tcp", addr, 5*time.Second)
	if err != nil {
		conn.Close(websocket.StatusInternalError, tr(r, "VNC не отвечает"))
		return
	}
	defer tcp.Close()
	ctx, cancel := context.WithCancel(r.Context())
	defer cancel()
	ws := websocket.NetConn(ctx, conn, websocket.MessageBinary)
	go func() {
		defer cancel()
		_, _ = io.Copy(ws, tcp)
	}()
	_, _ = io.Copy(tcp, ws)
}
