package api

import (
	"encoding/json"
	"net/http"
	"testing"
)

func TestErrorLanguage(t *testing.T) {
	srv, cl := newTestServer(t)
	get := func(set func(*http.Request)) string {
		req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/nope", nil)
		set(req)
		res, err := cl.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		var body struct{ Error string }
		_ = json.NewDecoder(res.Body).Decode(&body)
		return body.Error
	}
	if got := get(func(*http.Request) {}); got != "нет такого адреса" {
		t.Errorf("ru: %q", got)
	}
	if got := get(func(r *http.Request) { r.Header.Set("X-Panel-Lang", "en") }); got != "no such address" {
		t.Errorf("header: %q", got)
	}
	if got := get(func(r *http.Request) { r.AddCookie(&http.Cookie{Name: langCookie, Value: "en"}) }); got != "no such address" {
		t.Errorf("cookie: %q", got)
	}
}
