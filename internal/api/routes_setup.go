package api

import (
	"crypto/rand"
	"encoding/base32"
	"net/http"
	"net/url"
	"strings"
	"time"
)

// routesSetup — мастер первичной настройки. Состояние и создание первой учётки открыты без входа,
// но создать учётку можно только пока её нет; остальное — после входа.
func (s *Server) routesSetup(m *http.ServeMux) {
	m.HandleFunc("GET /api/setup", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, s.panel.SetupStatus(s.auth.envAccount()))
	})
	m.HandleFunc("POST /api/setup/account", func(w http.ResponseWriter, r *http.Request) {
		if !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
			writeError(w, http.StatusUnsupportedMediaType, "нужен Content-Type: application/json")
			return
		}
		var in struct {
			User     string `json:"user"`
			Password string `json:"password"`
			TOTP     bool   `json:"totp"`
		}
		if !readJSON(w, r, &in) {
			return
		}
		if err := s.panel.CreatePanelAccount(s.auth.envAccount(), in.User, in.Password); err != nil {
			writeResult(w, err)
			return
		}
		user := strings.TrimSpace(in.User)
		if err := s.startSession(w, user); err != nil {
			writeError(w, http.StatusInternalServerError, "учётка создана, но войти не удалось: войдите сами")
			return
		}
		s.log.Info("создана учётка панели", "user", user, "ip", clientIP(r))
		out := map[string]string{}
		if in.TOTP {
			secret := make([]byte, 20)
			_, _ = rand.Read(secret)
			s.panel.SetPendingTOTP(secret)
			enc := base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(secret)
			out["totpSecret"] = enc
			out["otpauth"] = "otpauth://totp/" + url.PathEscape("bmc-panel:"+user) + "?secret=" + enc + "&issuer=bmc-panel"
		}
		writeJSON(w, http.StatusOK, out)
	})
	m.HandleFunc("POST /api/setup/totp", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Code string `json:"code"`
		}
		if !readJSON(w, r, &in) {
			return
		}
		secret := s.panel.PendingTOTP()
		if secret == nil {
			writeError(w, http.StatusConflict, "одноразовые коды не включаются: начните заново")
			return
		}
		if !checkTOTP(secret, strings.TrimSpace(in.Code), time.Now()) {
			writeError(w, http.StatusBadRequest, "код не подошёл: проверьте время на телефоне и введите новый")
			return
		}
		enc := base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(secret)
		writeResult(w, s.panel.SaveTOTP(userOf(r), enc))
	}))
	m.HandleFunc("GET /api/setup/scan", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, s.panel.Scan())
	}))
	m.HandleFunc("POST /api/setup/scan", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeResult(w, s.panel.StartScan())
	}))
	m.HandleFunc("DELETE /api/setup/scan", s.private(func(w http.ResponseWriter, r *http.Request) {
		s.panel.StopScan()
		w.WriteHeader(http.StatusNoContent)
	}))
	m.HandleFunc("GET /api/setup/check", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, s.panel.Check())
	}))
	m.HandleFunc("POST /api/setup/check", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Host     string `json:"host"`
			User     string `json:"user"`
			Password string `json:"password"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, s.panel.StartCheck(in.Host, in.User, in.Password))
		}
	}))
	m.HandleFunc("POST /api/setup/bmc", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Name string `json:"name"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, s.panel.SaveBMC(userOf(r), in.Name))
		}
	}))
	m.HandleFunc("GET /api/server", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusOK, s.panel.Server())
	}))
	m.HandleFunc("PUT /api/server", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Name string `json:"name"`
			ATX  string `json:"atx"`
		}
		if readJSON(w, r, &in) {
			writeResult(w, s.panel.SetServer(userOf(r), in.Name, in.ATX))
		}
	}))
}
