package web

import (
	"context"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
)

// Пустой вызов должен уходить с Content-Length: 0 и без тела: на тело из пробела BMC зависает.
func TestEmptyCallHasZeroLength(t *testing.T) {
	var gotLen int64 = -1
	var gotBody string
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if strings.HasSuffix(r.URL.Path, "create.asp") {
			_, _ = io.WriteString(w, `X = { Y : [ { 'SESSION_COOKIE' : 'abc', 'CSRFTOKEN' : 'tok' }, {} ], HAPI_STATUS:0 };`)
			return
		}
		gotLen = r.ContentLength
		b, _ := io.ReadAll(r.Body)
		gotBody = string(b)
		if r.Header.Get("CSRFTOKEN") != "tok" {
			w.WriteHeader(http.StatusForbidden)
			return
		}
		_, _ = io.WriteString(w, `X = { Y : [ { 'A' : 1 }, {} ], HAPI_STATUS:0 };`)
	}))
	defer srv.Close()
	host := strings.TrimPrefix(srv.URL, "https://")
	c := New(func() Target { return Target{Host: host, User: "u", Password: "p"} })
	recs, err := c.Call(context.Background(), "getfwinfo", nil)
	if err != nil || len(recs) != 1 {
		t.Fatalf("%v %v", recs, err)
	}
	if gotLen != 0 || gotBody != "" {
		t.Fatalf("тело %q, длина %d", gotBody, gotLen)
	}
}
