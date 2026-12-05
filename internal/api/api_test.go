package api

import (
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"bmc-panel/internal/app"
	"bmc-panel/internal/bmc/fake"
	"bmc-panel/internal/platform/store"
)

func newTestServer(t *testing.T) (*httptest.Server, *http.Client) { return newTestServerAt(t, "") }

func newTestServerAt(t *testing.T, base string) (*httptest.Server, *http.Client) {
	return newTestServerOpt(t, base, nil)
}

func newTestServerOpt(t *testing.T, base string, tune func(*app.Options)) (*httptest.Server, *http.Client) {
	return newTestServerAuth(t, base, tune, &Auth{User: "admin", Pass: "secret"})
}

func newTestServerAuth(t *testing.T, base string, tune func(*app.Options), auth *Auth) (*httptest.Server, *http.Client) {
	t.Helper()
	st, err := store.Open(t.TempDir())
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { st.Close() })
	f := fake.New()
	f.Delay = 0
	log := slog.New(slog.NewTextHandler(io.Discard, nil))
	opt := app.Options{Host: func() string { return "заглушка" }, PanelBMCUser: func() string { return "bmcadmin" }, Fake: true, Poll: time.Second, HistoryDays: 1}
	if tune != nil {
		tune(&opt)
	}
	p := app.New(f, st, opt, log)
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	go p.Run(ctx)
	time.Sleep(200 * time.Millisecond)
	ui := fstest.MapFS{"index.html": {Data: []byte("<!doctype html><html><head></head><body>ui</body></html>")}}
	srv := httptest.NewServer(New(p, st, auth, ui, base, log).Handler())
	t.Cleanup(srv.Close)
	jar, _ := cookiejar.New(nil)
	return srv, &http.Client{Jar: jar}
}

func call(t *testing.T, c *http.Client, method, url, body string) (int, string) {
	t.Helper()
	req, _ := http.NewRequest(method, url, strings.NewReader(body))
	if body != "" {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := c.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, string(b)
}

func TestFlow(t *testing.T) {
	srv, c := newTestServer(t)
	u := srv.URL

	if code, _ := call(t, c, "GET", u+"/api/state", ""); code != 401 {
		t.Fatalf("без входа: %d", code)
	}
	if code, _ := call(t, c, "POST", u+"/api/login", `{"password":"wrong","code":""}`); code != 401 {
		t.Fatalf("неверный пароль: %d", code)
	}
	if code, _ := call(t, c, "POST", u+"/api/login", `{"password":"secret","code":""}`); code != 204 {
		t.Fatalf("вход: %d", code)
	}
	code, body := call(t, c, "GET", u+"/api/state", "")
	var st struct {
		Power   string                   `json:"power"`
		Overall string                   `json:"overall"`
		BMC     struct{ Reachable bool } `json:"bmc"`
	}
	_ = json.Unmarshal([]byte(body), &st)
	if code != 200 || st.Power != "on" || !st.BMC.Reachable || st.Overall != "ok" {
		t.Fatalf("состояние %d %s", code, body)
	}

	if code, body := call(t, c, "POST", u+"/api/power", `{"action":"off","confirm":"yes"}`); code != 400 {
		t.Fatalf("снятие питания без имени: %d %s", code, body)
	}
	if code, body := call(t, c, "POST", u+"/api/power", `{"action":"off","confirm":"rd450x"}`); code != 204 {
		t.Fatalf("снятие питания: %d %s", code, body)
	}
	if code, body := call(t, c, "PUT", u+"/api/users/2", `{"enabled":false}`); code != 409 {
		t.Fatalf("учётка панели: %d %s", code, body)
	}
	if code, body := call(t, c, "PUT", u+"/api/services/1", `{"enabled":false,"timeout":1800}`); code != 409 {
		t.Fatalf("веб BMC: %d %s", code, body)
	}
	if code, body := call(t, c, "PUT", u+"/api/boot", `{"device":"pxe","persistent":false,"uefi":true}`); code != 204 {
		t.Fatalf("загрузка: %d %s", code, body)
	}
	if _, body := call(t, c, "GET", u+"/api/boot", ""); !strings.Contains(body, `"pxe"`) {
		t.Fatalf("загрузка не сохранилась: %s", body)
	}
	if code, body := call(t, c, "POST", u+"/api/events/clear", `{"confirm":"yes"}`); code != 204 {
		t.Fatalf("очистка журнала: %d %s", code, body)
	}
	_, body = call(t, c, "GET", u+"/api/audit", "")
	for _, a := range []string{"power.off", "boot", "sel.clear"} {
		if !strings.Contains(body, `"action":"`+a+`"`) {
			t.Fatalf("в журнале нет %s: %s", a, body)
		}
	}
	if _, body := call(t, c, "GET", u+"/settings/boot", ""); !strings.Contains(body, "ui") {
		t.Fatalf("маршрут интерфейса: %s", body)
	}
	req, _ := http.NewRequest("POST", u+"/api/identify", strings.NewReader(`{"seconds":5}`))
	req.Header.Set("Content-Type", "text/plain")
	if resp, _ := c.Do(req); resp.StatusCode != 415 {
		t.Fatalf("не-JSON запрос должен отклоняться: %d", resp.StatusCode)
	}
}

func TestLoginLimit(t *testing.T) {
	srv, c := newTestServer(t)
	for i := 0; i < 5; i++ {
		call(t, c, "POST", srv.URL+"/api/login", `{"password":"x","code":""}`)
	}
	if code, _ := call(t, c, "POST", srv.URL+"/api/login", `{"password":"secret","code":""}`); code != 429 {
		t.Fatalf("ждали 429, получили %d", code)
	}
}

func TestTOTP(t *testing.T) {
	sec, _ := DecodeSecret("JBSWY3DPEHPK3PXP")
	now := time.Unix(1796384000, 0)
	code := totpCode(sec, now.Unix()/30)
	if !checkTOTP(sec, code, now.Add(25*time.Second)) || checkTOTP(sec, "000000", now) && code != "000000" {
		t.Fatal("TOTP")
	}
}

func TestBasePath(t *testing.T) {
	srv, c := newTestServerAt(t, "/absproxy/8095")
	u := srv.URL + "/absproxy/8095"
	if code, _ := call(t, c, "POST", u+"/api/login", `{"password":"secret","code":""}`); code != 204 {
		t.Fatalf("вход под префиксом: %d", code)
	}
	if code, _ := call(t, c, "GET", u+"/api/state", ""); code != 200 {
		t.Fatalf("API под префиксом: %d", code)
	}
	if _, body := call(t, c, "GET", u+"/settings/boot", ""); !strings.Contains(body, `<base href="/absproxy/8095/">`) {
		t.Fatalf("нет <base>: %s", body)
	}
	if code, _ := call(t, c, "GET", srv.URL+"/api/state", ""); code != 404 {
		t.Fatalf("без префикса должно быть 404: %d", code)
	}
}
