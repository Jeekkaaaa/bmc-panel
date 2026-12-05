package api

import (
	"encoding/base32"
	"encoding/json"
	"net/http"
	"net/http/cookiejar"
	"strings"
	"testing"
	"time"
)

func TestAccount(t *testing.T) {
	srv, c := newTestServerAuth(t, "", nil, &Auth{})
	if code, body := call(t, c, "POST", srv.URL+"/api/setup/account", `{"user":"ivan","password":"старый-пароль-12"}`); code != 200 {
		t.Fatalf("учётка: %d %s", code, body)
	}
	// Второй браузер.
	jar, _ := cookiejar.New(nil)
	c2 := &http.Client{Jar: jar}
	if code, _ := call(t, c2, "POST", srv.URL+"/api/login", `{"password":"старый-пароль-12"}`); code != 204 {
		t.Fatalf("второй вход: %d", code)
	}
	var acc struct {
		User     string `json:"user"`
		Env      bool   `json:"env"`
		Sessions []struct {
			ID      string `json:"id"`
			Current bool   `json:"current"`
		} `json:"sessions"`
	}
	_, body := call(t, c, "GET", srv.URL+"/api/account", "")
	_ = json.Unmarshal([]byte(body), &acc)
	if acc.User != "ivan" || acc.Env || len(acc.Sessions) != 2 {
		t.Fatalf("учётка: %s", body)
	}
	if code, _ := call(t, c, "PUT", srv.URL+"/api/account/password", `{"current":"не тот","password":"новый-пароль-123"}`); code != 400 {
		t.Fatalf("неверный текущий пароль: %d", code)
	}
	if code, body := call(t, c, "PUT", srv.URL+"/api/account/password", `{"current":"старый-пароль-12","password":"новый-пароль-123"}`); code != 204 {
		t.Fatalf("смена пароля: %d %s", code, body)
	}
	if code, _ := call(t, c2, "GET", srv.URL+"/api/account", ""); code != 401 {
		t.Fatalf("второй браузер должен выйти: %d", code)
	}
	if code, _ := call(t, c, "PUT", srv.URL+"/api/account/user", `{"name":"petr"}`); code != 204 {
		t.Fatal("смена имени")
	}
	if _, body := call(t, c, "GET", srv.URL+"/api/session", ""); !strings.Contains(body, `"petr"`) {
		t.Fatalf("сеанс после смены имени: %s", body)
	}
	// Коды: пароль → секрет и QR → код из приложения.
	_, body = call(t, c, "POST", srv.URL+"/api/account/totp", `{"password":"новый-пароль-123"}`)
	var en struct{ Secret, QR string }
	_ = json.Unmarshal([]byte(body), &en)
	if en.Secret == "" || !strings.HasPrefix(en.QR, "data:image/png;base64,") {
		t.Fatalf("включение кодов: %s", body)
	}
	secret, _ := base32.StdEncoding.WithPadding(base32.NoPadding).DecodeString(en.Secret)
	code := totpCode(secret, time.Now().Unix()/30)
	if c, _ := call(t, c, "POST", srv.URL+"/api/account/totp/confirm", `{"code":"`+code+`"}`); c != 204 {
		t.Fatalf("подтверждение кода: %d", c)
	}
	if _, body := call(t, c, "GET", srv.URL+"/api/session", ""); !strings.Contains(body, `"totp":true`) {
		t.Fatalf("коды не включились: %s", body)
	}
	if c, _ := call(t, c, "DELETE", srv.URL+"/api/account/totp", `{"password":"новый-пароль-123","code":"000000x"}`); c != 400 {
		t.Fatalf("выключение без кода: %d", c)
	}
	if c, _ := call(t, c, "DELETE", srv.URL+"/api/account/totp", `{"password":"новый-пароль-123","code":"`+code+`"}`); c != 204 {
		t.Fatalf("выключение: %d", c)
	}
	// Свой сеанс по ID не завершить.
	_, body = call(t, c, "GET", srv.URL+"/api/account", "")
	_ = json.Unmarshal([]byte(body), &acc)
	if c, _ := call(t, c, "DELETE", srv.URL+"/api/account/sessions/"+acc.Sessions[0].ID, `{}`); c != 400 {
		t.Fatalf("свой сеанс: %d", c)
	}
}

func TestAccountFromEnv(t *testing.T) {
	srv, c := newTestServer(t)
	call(t, c, "POST", srv.URL+"/api/login", `{"password":"secret"}`)
	if code, _ := call(t, c, "PUT", srv.URL+"/api/account/password", `{"current":"secret","password":"новый-пароль-123"}`); code != 409 {
		t.Fatalf("учётка из окружения меняется: %d", code)
	}
}
