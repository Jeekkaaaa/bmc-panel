package api

import (
	"bytes"
	"context"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"

	"bmc-panel/internal/bmc/fake"
)

func TestBackupsAPI(t *testing.T) {
	srv, c := newTestServer(t)
	u := srv.URL
	if code, _ := call(t, c, "GET", u+"/api/bmc/backups", ""); code != 401 {
		t.Fatalf("без входа список копий закрыт: %d", code)
	}
	call(t, c, "POST", u+"/api/login", `{"password":"secret","code":""}`)
	if code, body := call(t, c, "POST", u+"/api/bmc/backups", "{}"); code != 204 {
		t.Fatalf("копия: %d %s", code, body)
	}
	for i := 0; ; i++ {
		_, body := call(t, c, "GET", u+"/api/bmc/backups", "")
		if strings.Contains(body, `"id":1,`) {
			break
		}
		if i > 100 {
			t.Fatalf("копия не появилась: %s", body)
		}
		time.Sleep(20 * time.Millisecond)
	}
	resp, err := c.Get(u + "/api/bmc/backups/1/file")
	if err != nil {
		t.Fatal(err)
	}
	data, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if !bytes.HasPrefix(data, []byte("$$$Version=")) || !strings.Contains(resp.Header.Get("Content-Disposition"), "attachment") {
		t.Fatalf("скачивание: %q %q", resp.Header.Get("Content-Disposition"), data[:20])
	}
	put := func(body []byte, ctype string) int {
		req, _ := http.NewRequest("PUT", u+"/api/bmc/backups/import", bytes.NewReader(body))
		req.Header.Set("Content-Type", ctype)
		r, err := c.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		r.Body.Close()
		return r.StatusCode
	}
	if code := put(data, "text/plain"); code != 415 {
		t.Fatalf("загрузка не сырым телом: %d", code)
	}
	if code := put([]byte("junk"), "application/octet-stream"); code != 400 {
		t.Fatalf("мусор: %d", code)
	}
	other, _ := fake.New().ConfigBackup(context.Background())
	if code := put(other, "application/octet-stream"); code != 200 {
		t.Fatalf("загрузка копии: %d", code)
	}
	if code, body := call(t, c, "POST", u+"/api/bmc/backups/1/restore", `{"confirm":"yes"}`); code != 400 || !strings.Contains(body, "RD450x") {
		t.Fatalf("восстановление без имени сервера: %d %s", code, body)
	}
	if code, _ := call(t, c, "GET", u+"/api/bmc/backups/99", ""); code != 400 {
		t.Fatalf("нет копии: %d", code)
	}
	if code, _ := call(t, c, "DELETE", u+"/api/bmc/backups/2", "{}"); code != 204 {
		t.Fatalf("удаление: %d", code)
	}
}
