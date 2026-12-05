package api

import (
	"crypto/rand"
	"encoding/base32"
	"encoding/base64"
	"net/http"
	"net/url"
	"strings"
	"time"

	"rsc.io/qr"
)

// routesAccount — страница «Учётка»: пароль, имя, одноразовые коды, сеансы.
func (s *Server) routesAccount(m *http.ServeMux) {
	m.HandleFunc("GET /api/account", s.private(func(w http.ResponseWriter, r *http.Request) {
		sessions, err := s.panel.Sessions(currentHash(r))
		if err != nil {
			writeResult(w, err)
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{
			"user":     userOf(r),
			"env":      s.auth.envAccount(),
			"totp":     s.totp() != nil,
			"totpEnv":  s.auth.TOTP != nil,
			"minLen":   12,
			"sessions": sessions,
		})
	}))
	m.HandleFunc("PUT /api/account/password", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Current  string `json:"current"`
			Password string `json:"password"`
		}
		if !readJSON(w, r, &in) || !s.checkPassword(w, r, in.Current) {
			return
		}
		writeResult(w, s.panel.ChangePanelPassword(s.auth.envAccount(), userOf(r), in.Password, currentHash(r)))
	}))
	m.HandleFunc("PUT /api/account/user", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Name string `json:"name"`
		}
		if !readJSON(w, r, &in) {
			return
		}
		writeResult(w, s.panel.RenamePanelUser(s.auth.envAccount(), userOf(r), in.Name))
	}))
	// Включение кодов: пароль → секрет и QR; затем код из приложения → коды включены.
	m.HandleFunc("POST /api/account/totp", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Password string `json:"password"`
		}
		if !readJSON(w, r, &in) {
			return
		}
		if s.auth.TOTP != nil {
			writeError(w, http.StatusConflict, "коды заданы в файле настроек службы (PANEL_TOTP_SECRET): меняйте их там")
			return
		}
		if !s.checkPassword(w, r, in.Password) {
			return
		}
		secret := make([]byte, 20)
		_, _ = rand.Read(secret)
		s.panel.SetPendingTOTP(secret)
		enc := base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(secret)
		link := otpauth(userOf(r), enc)
		out := map[string]string{"secret": enc, "otpauth": link}
		if c, err := qr.Encode(link, qr.M); err == nil {
			c.Scale = 6
			out["qr"] = "data:image/png;base64," + base64.StdEncoding.EncodeToString(c.PNG())
		}
		writeJSON(w, http.StatusOK, out)
	}))
	m.HandleFunc("POST /api/account/totp/confirm", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Code string `json:"code"`
		}
		if !readJSON(w, r, &in) {
			return
		}
		secret := s.panel.PendingTOTP()
		if secret == nil {
			writeError(w, http.StatusConflict, "коды не включаются: начните заново")
			return
		}
		if !checkTOTP(secret, strings.ReplaceAll(strings.TrimSpace(in.Code), " ", ""), time.Now()) {
			writeError(w, http.StatusBadRequest, "код не подошёл: проверьте время на телефоне и введите новый")
			return
		}
		writeResult(w, s.panel.EnableTOTP(userOf(r), base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(secret)))
	}))
	m.HandleFunc("DELETE /api/account/totp", s.private(func(w http.ResponseWriter, r *http.Request) {
		var in struct {
			Password string `json:"password"`
			Code     string `json:"code"`
		}
		if !readJSON(w, r, &in) {
			return
		}
		if s.auth.TOTP != nil {
			writeError(w, http.StatusConflict, "коды заданы в файле настроек службы (PANEL_TOTP_SECRET): уберите их там")
			return
		}
		secret := s.totp()
		if secret == nil {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if !s.checkPassword(w, r, in.Password) {
			return
		}
		if !checkTOTP(secret, strings.ReplaceAll(strings.TrimSpace(in.Code), " ", ""), time.Now()) {
			writeError(w, http.StatusBadRequest, "код не подошёл")
			return
		}
		writeResult(w, s.panel.DisableTOTP(userOf(r)))
	}))
	m.HandleFunc("DELETE /api/account/sessions/{id}", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeResult(w, s.panel.EndSession(userOf(r), r.PathValue("id"), currentHash(r)))
	}))
	m.HandleFunc("DELETE /api/account/sessions", s.private(func(w http.ResponseWriter, r *http.Request) {
		writeResult(w, s.panel.EndOtherSessions(userOf(r), currentHash(r)))
	}))
}

func otpauth(user, secret string) string {
	return "otpauth://totp/" + url.PathEscape("bmc-panel:"+user) + "?secret=" + secret + "&issuer=bmc-panel"
}

// checkPassword сверяет пароль вошедшего; неудачи считаются так же, как при входе.
func (s *Server) checkPassword(w http.ResponseWriter, r *http.Request, pass string) bool {
	ip := clientIP(r)
	if s.auth.limited(ip) {
		writeError(w, http.StatusTooManyRequests, "слишком много попыток, подождите 10 минут")
		return false
	}
	_, check, ok := s.account()
	if !ok || !check(pass) {
		s.auth.fail(ip)
		writeError(w, http.StatusBadRequest, "пароль панели не подошёл")
		return false
	}
	return true
}
