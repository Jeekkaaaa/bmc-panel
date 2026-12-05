package api

import (
	"crypto/rand"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"net"
	"net/http"
	"strings"
	"sync"
	"time"

	"golang.org/x/crypto/bcrypt"

	"bmc-panel/internal/app"
)

const (
	cookieName = "bmcpanel_session"
	sessionTTL = 12 * time.Hour
	failLimit  = 5
	failWindow = 10 * time.Minute
)

type Auth struct {
	User   string
	Pass   string
	Hash   string
	TOTP   []byte
	Secure bool

	mu    sync.Mutex
	fails map[string][]time.Time
}

func hashToken(t string) string {
	h := sha256.Sum256([]byte(t))
	return hex.EncodeToString(h[:])
}

func clientIP(r *http.Request) string {
	host, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return host
}

// limited — слишком много ошибок входа с этого адреса.
func (a *Auth) limited(ip string) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.fails == nil {
		a.fails = map[string][]time.Time{}
	}
	cut := time.Now().Add(-failWindow)
	list := a.fails[ip][:0]
	for _, t := range a.fails[ip] {
		if t.After(cut) {
			list = append(list, t)
		}
	}
	if len(list) == 0 {
		delete(a.fails, ip)
	} else {
		a.fails[ip] = list
	}
	return len(list) >= failLimit
}

func (a *Auth) fail(ip string) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.fails == nil {
		a.fails = map[string][]time.Time{}
	}
	a.fails[ip] = append(a.fails[ip], time.Now())
}

// envAccount — учётка панели задана окружением (PANEL_PASSWORD или PANEL_PASSWORD_HASH).
func (a *Auth) envAccount() bool { return a.Hash != "" || a.Pass != "" }

// account — имя и проверка пароля: из окружения, иначе созданная мастером. ok=false — учётки нет.
func (s *Server) account() (user string, check func(string) bool, ok bool) {
	a := s.auth
	if a.envAccount() {
		return a.User, func(p string) bool {
			if a.Hash != "" {
				return bcrypt.CompareHashAndPassword([]byte(a.Hash), []byte(p)) == nil
			}
			return subtle.ConstantTimeCompare([]byte(a.Pass), []byte(p)) == 1
		}, true
	}
	u, h := s.panel.PanelAccount()
	if h == "" {
		return "", nil, false
	}
	return u, func(p string) bool { return bcrypt.CompareHashAndPassword([]byte(h), []byte(p)) == nil }, true
}

// totp — секрет одноразовых кодов: из окружения, иначе включённый в мастере; nil — без кодов.
func (s *Server) totp() []byte {
	if s.auth.TOTP != nil {
		return s.auth.TOTP
	}
	if v, _ := s.store.Get(app.KVPanelTOTP); v != "" {
		if b, err := DecodeSecret(v); err == nil {
			return b
		}
	}
	return nil
}

func newToken() string {
	b := make([]byte, 32)
	_, _ = rand.Read(b)
	return hex.EncodeToString(b)
}

func (s *Server) setCookie(w http.ResponseWriter, value string, maxAge int) {
	http.SetCookie(w, &http.Cookie{Name: cookieName, Value: value, Path: "/", MaxAge: maxAge,
		HttpOnly: true, Secure: s.auth.Secure, SameSite: http.SameSiteStrictMode})
}

// currentHash — хеш токена сеанса, из которого пришёл запрос.
func currentHash(r *http.Request) string {
	c, err := r.Cookie(cookieName)
	if err != nil || c.Value == "" {
		return ""
	}
	return hashToken(c.Value)
}

// sessionUser — кто вошёл, или "".
func (s *Server) sessionUser(r *http.Request) string {
	c, err := r.Cookie(cookieName)
	if err != nil || c.Value == "" {
		return ""
	}
	u, err := s.store.SessionUser(hashToken(c.Value))
	if err != nil {
		return ""
	}
	return u
}

func (s *Server) handleSession(w http.ResponseWriter, r *http.Request) {
	u := s.sessionUser(r)
	_, _, has := s.account()
	body := map[string]any{"totp": s.totp() != nil, "setup": !has, "server": s.panel.ServerName()}
	if u == "" {
		writeJSON(w, http.StatusUnauthorized, body)
		return
	}
	body["user"] = u
	writeJSON(w, http.StatusOK, body)
}

func (s *Server) handleLogin(w http.ResponseWriter, r *http.Request) {
	ip := clientIP(r)
	if s.auth.limited(ip) {
		writeError(w, http.StatusTooManyRequests, "слишком много попыток, подождите 10 минут")
		return
	}
	var in struct {
		User     string `json:"user"` // необязательно: учётка у панели одна
		Password string `json:"password"`
		Code     string `json:"code"`
	}
	if !readJSON(w, r, &in) {
		return
	}
	user, check, has := s.account()
	if !has {
		writeError(w, http.StatusConflict, "панель ещё не настроена: создайте учётку")
		return
	}
	ok := check(in.Password) && (in.User == "" || strings.TrimSpace(in.User) == user)
	if secret := s.totp(); secret != nil {
		ok = checkTOTP(secret, in.Code, time.Now()) && ok
	}
	if !ok {
		s.auth.fail(ip)
		s.log.Warn("неудачный вход", "ip", ip)
		writeError(w, http.StatusUnauthorized, "неверный пароль или код")
		return
	}
	if err := s.startSession(w, r, user); err != nil {
		writeError(w, http.StatusInternalServerError, "не удалось создать сессию")
		return
	}
	s.log.Info("вход", "user", user, "ip", ip)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) handleLogout(w http.ResponseWriter, r *http.Request) {
	if c, err := r.Cookie(cookieName); err == nil {
		_ = s.store.DeleteSession(hashToken(c.Value))
	}
	s.setCookie(w, "", -1)
	w.WriteHeader(http.StatusNoContent)
}

func (s *Server) startSession(w http.ResponseWriter, r *http.Request, user string) error {
	tok := newToken()
	agent := r.UserAgent()
	if len(agent) > 300 {
		agent = agent[:300]
	}
	if err := s.store.AddSession(hashToken(tok), user, time.Now().Add(sessionTTL), clientIP(r), agent); err != nil {
		return err
	}
	s.setCookie(w, tok, int(sessionTTL.Seconds()))
	return nil
}
