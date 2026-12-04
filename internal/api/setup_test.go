package api

import (
	"context"
	"errors"
	"io"
	"log/slog"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"strings"
	"sync"
	"testing"
	"testing/fstest"
	"time"

	"bmc-panel/internal/app"
	"bmc-panel/internal/bmc/fake"
	"bmc-panel/internal/platform/store"
)

// stubSetup — поиск находит один BMC, проверка проходит с паролем «good».
type stubSetup struct {
	mu   sync.Mutex
	user string
}

func (s *stubSetup) Subnets() []string { return []string{"192.0.2.0/24"} }
func (s *stubSetup) BMCConfigured() bool {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.user != ""
}
func (s *stubSetup) Scan(ctx context.Context, progress func(int, int), found func(app.SetupCandidate)) error {
	progress(128, 256)
	found(app.SetupCandidate{IP: "192.0.2.107", Vendor: "AMI MegaRAC", Web: true})
	progress(256, 256)
	return nil
}
func (s *stubSetup) Check(ctx context.Context, host, user, pass string, step func(app.CheckStep)) (app.SetupBMC, error) {
	step(app.CheckStep{Key: "net", State: "ok"})
	if pass != "good" {
		step(app.CheckStep{Key: "ipmi", State: "fail", Detail: "не пустило"})
		return app.SetupBMC{}, errors.New("не пустило")
	}
	for _, k := range []string{"ipmi", "web", "board", "clock"} {
		step(app.CheckStep{Key: k, State: "ok"})
	}
	return app.SetupBMC{MAC: "AA:BB:CC:DD:EE:FF"}, nil
}
func (s *stubSetup) ApplyBMC(host, user, pass string, info app.SetupBMC) error {
	s.mu.Lock()
	s.user = user
	s.mu.Unlock()
	return nil
}

func newSetupServer(t *testing.T) (*httptest.Server, *http.Client) {
	t.Helper()
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	f := fake.New()
	f.Delay = 0
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	opt := app.Options{Host: func() string { return "заглушка" }, PanelBMCUser: func() string { return "" }, Fake: true, Poll: time.Hour, HistoryDays: 1, Setup: &stubSetup{}}
	p := app.New(f, st, opt, log)
	ui := fstest.MapFS{"index.html": {Data: []byte("<!doctype html><html><head></head><body>ui</body></html>")}}
	srv := httptest.NewServer(New(p, st, &Auth{User: "admin"}, ui, "", log).Handler())
	t.Cleanup(srv.Close)
	jar, _ := cookiejar.New(nil)
	return srv, &http.Client{Jar: jar}
}

func waitFor(t *testing.T, c *http.Client, url, want string) string {
	t.Helper()
	for i := 0; i < 50; i++ {
		if _, b := call(t, c, "GET", url, ""); strings.Contains(b, want) {
			return b
		}
		time.Sleep(20 * time.Millisecond)
	}
	_, b := call(t, c, "GET", url, "")
	t.Fatalf("%s: нет %q в %s", url, want, b)
	return ""
}

func TestSetupWizard(t *testing.T) {
	srv, c := newSetupServer(t)
	u := srv.URL

	if _, b := call(t, c, "GET", u+"/api/setup", ""); !strings.Contains(b, `"needed":true`) || !strings.Contains(b, `"account":false`) {
		t.Fatalf("состояние до настройки: %s", b)
	}
	if _, b := call(t, c, "GET", u+"/api/session", ""); !strings.Contains(b, `"setup":true`) {
		t.Fatalf("сессия должна звать в мастер: %s", b)
	}
	if code, _ := call(t, c, "POST", u+"/api/login", `{"password":"whatever-long","code":""}`); code != 409 {
		t.Fatalf("вход без учётки: %d", code)
	}
	if code, _ := call(t, c, "POST", u+"/api/setup/scan", "{}"); code != 401 {
		t.Fatalf("поиск без входа: %d", code)
	}
	if code, _ := call(t, c, "POST", u+"/api/setup/account", `{"user":"admin","password":"short"}`); code != 400 {
		t.Fatalf("короткий пароль: %d", code)
	}
	if code, b := call(t, c, "POST", u+"/api/setup/account", `{"user":"admin","password":"correct-horse-1","totp":true}`); code != 200 || !strings.Contains(b, "otpauth://") {
		t.Fatalf("создание учётки: %d %s", code, b)
	}
	// Вторую учётку чужой не создаст.
	other, _ := cookiejar.New(nil)
	if code, _ := call(t, &http.Client{Jar: other}, "POST", u+"/api/setup/account", `{"user":"evil","password":"correct-horse-2"}`); code != 409 {
		t.Fatalf("повторное создание: %d", code)
	}
	if code, _ := call(t, c, "POST", u+"/api/setup/totp", `{"code":"000000"}`); code != 400 {
		t.Fatalf("неверный код: %d", code)
	}

	if code, _ := call(t, c, "POST", u+"/api/setup/scan", "{}"); code != 204 {
		t.Fatalf("старт поиска: %d", code)
	}
	waitFor(t, c, u+"/api/setup/scan", `"192.0.2.107"`)

	if code, _ := call(t, c, "POST", u+"/api/setup/bmc", "{}"); code != 409 {
		t.Fatalf("сохранение без проверки: %d", code)
	}
	if code, _ := call(t, c, "POST", u+"/api/setup/check", `{"host":"192.0.2.107","user":"ADMIN","password":"bad"}`); code != 204 {
		t.Fatalf("старт проверки: %d", code)
	}
	b := waitFor(t, c, u+"/api/setup/check", `"running":false`)
	if !strings.Contains(b, `"fail"`) || !strings.Contains(b, `"skip"`) {
		t.Fatalf("провал проверки: %s", b)
	}
	if code, _ := call(t, c, "POST", u+"/api/setup/bmc", "{}"); code != 409 {
		t.Fatalf("сохранение после провала: %d", code)
	}
	call(t, c, "POST", u+"/api/setup/check", `{"host":"192.0.2.107","user":"ADMIN","password":"good"}`)
	if b := waitFor(t, c, u+"/api/setup/check", `"running":false`); !strings.Contains(b, `"ok":true`) {
		t.Fatalf("удачная проверка: %s", b)
	}
	if code, _ := call(t, c, "POST", u+"/api/setup/bmc", `{"name":"с\nпереводом"}`); code != 400 {
		t.Fatalf("плохое название: %d", code)
	}
	if code, b := call(t, c, "POST", u+"/api/setup/bmc", `{"name":"Гаражный"}`); code != 204 {
		t.Fatalf("сохранение: %d %s", code, b)
	}
	if _, b := call(t, c, "GET", u+"/api/server", ""); !strings.Contains(b, `"name":"Гаражный"`) || !strings.Contains(b, `"atx":"auto"`) {
		t.Fatalf("сервер: %s", b)
	}
	if code, _ := call(t, c, "PUT", u+"/api/server", `{"atx":"off"}`); code != 204 {
		t.Fatalf("смена режима ATX: %d", code)
	}
	if _, b := call(t, c, "GET", u+"/api/server", ""); !strings.Contains(b, `"atxActive":false`) || !strings.Contains(b, `"name":"Гаражный"`) {
		t.Fatalf("после смены: %s", b)
	}
	if code, _ := call(t, c, "POST", u+"/api/power", `{"action":"off","confirm":"RD450x"}`); code != 400 {
		t.Fatalf("снятие питания со старым именем: %d", code)
	}
	if _, b := call(t, c, "GET", u+"/api/setup", ""); !strings.Contains(b, `"needed":false`) {
		t.Fatalf("после настройки: %s", b)
	}

	// Новая учётка работает для входа с чистого браузера.
	jar, _ := cookiejar.New(nil)
	fresh := &http.Client{Jar: jar}
	if code, _ := call(t, fresh, "POST", u+"/api/login", `{"user":"admin","password":"correct-horse-1","code":""}`); code != 204 {
		t.Fatalf("вход новой учёткой: %d", code)
	}
	if code, _ := call(t, fresh, "POST", u+"/api/login", `{"user":"admin","password":"wrong-password","code":""}`); code != 401 {
		t.Fatalf("неверный пароль новой учётки: %d", code)
	}
}
