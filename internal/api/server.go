// Package api — HTTP-маршруты панели, вход и отдача интерфейса.
package api

import (
	"context"
	"html"
	"io/fs"
	"log/slog"
	"net/http"
	"strings"

	"bmc-panel/internal/app"
	"bmc-panel/internal/platform/store"
)

type ctxKey struct{}

type Server struct {
	panel *app.Panel
	store *store.Store
	auth  *Auth
	log   *slog.Logger
	ui    fs.FS
	base  string
}

// New собирает сервер. base — префикс за обратным прокси ("" — корень сайта).
func New(p *app.Panel, s *store.Store, a *Auth, ui fs.FS, base string, log *slog.Logger) *Server {
	return &Server{panel: p, store: s, auth: a, ui: ui, base: base, log: log}
}

func userOf(r *http.Request) string { u, _ := r.Context().Value(ctxKey{}).(string); return u }

// private пускает только вошедших. Для изменяющих запросов требует JSON:
// вместе с SameSite=Strict это закрывает подделку запросов с чужих страниц.
func (s *Server) private(h http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		u := s.sessionUser(r)
		if u == "" {
			writeError(w, http.StatusUnauthorized, "нужно войти")
			return
		}
		if r.Method != http.MethodGet && !strings.HasPrefix(r.Header.Get("Content-Type"), "application/json") {
			writeError(w, http.StatusUnsupportedMediaType, "нужен Content-Type: application/json")
			return
		}
		h(w, r.WithContext(context.WithValue(r.Context(), ctxKey{}, u)))
	}
}

func (s *Server) Handler() http.Handler {
	m := http.NewServeMux()
	m.HandleFunc("GET /api/session", s.handleSession)
	m.HandleFunc("POST /api/login", s.handleLogin)
	m.HandleFunc("POST /api/logout", s.handleLogout)
	s.routesState(m)
	s.routesPower(m)
	s.routesEvents(m)
	s.routesSettings(m)
	s.routesKVM(m)
	s.routesBackups(m)
	s.routesRemoteMedia(m)
	s.routesSetup(m)
	s.routesAccount(m)
	s.routesUpdate(m)
	m.HandleFunc("GET /api/sol", s.handleSOL)
	m.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		writeError(w, http.StatusNotFound, "нет такого адреса")
	})
	m.Handle("/", s.static())
	if s.base == "" {
		return securityHeaders(withLang(m))
	}
	root := http.NewServeMux()
	root.Handle(s.base+"/", http.StripPrefix(s.base, m))
	root.Handle(s.base, http.RedirectHandler(s.base+"/", http.StatusFound))
	return securityHeaders(withLang(root))
}

func securityHeaders(h http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "same-origin")
		w.Header().Set("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; connect-src 'self'; img-src 'self' data:; frame-ancestors 'none'")
		h.ServeHTTP(w, r)
	})
}

// static отдаёт собранный интерфейс; неизвестные пути — index.html (маршруты React).
func (s *Server) static() http.Handler {
	files := http.FileServer(http.FS(s.ui))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		p := strings.TrimPrefix(r.URL.Path, "/")
		if p != "" {
			if _, err := fs.Stat(s.ui, p); err == nil {
				if strings.HasPrefix(p, "assets/") {
					w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
				}
				files.ServeHTTP(w, r)
				return
			}
		}
		b, err := fs.ReadFile(s.ui, "index.html")
		if err != nil {
			http.Error(w, "интерфейс не собран: cd web && pnpm build", http.StatusServiceUnavailable) // i18n-ignore: подсказка разработчику
			return
		}
		// <base> нужен всегда: пути к файлам относительные, а страница открывается и по глубоким адресам.
		page := strings.Replace(string(b), "<head>", `<head><base href="`+html.EscapeString(s.base)+`/">`, 1)
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-cache")
		_, _ = w.Write([]byte(page))
	})
}
