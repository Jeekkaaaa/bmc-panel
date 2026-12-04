package api

import (
	"context"
	"net/http"
	"os/exec"
	"strings"
	"testing"
	"time"

	"github.com/coder/websocket"

	"bmc-panel/internal/app"
	"bmc-panel/internal/kvm"
)

func login(t *testing.T, c *http.Client, u string) {
	t.Helper()
	if code, _ := call(t, c, "POST", u+"/api/login", `{"password":"secret","code":""}`); code != 204 {
		t.Fatalf("вход: %d", code)
	}
}

func TestMedia(t *testing.T) {
	dir := t.TempDir()
	srv, c := newTestServerOpt(t, "", func(o *app.Options) { o.MediaDir = dir })
	u := srv.URL
	login(t, c, u)

	put := func(name, ctype string) int {
		req, _ := http.NewRequest("PUT", u+"/api/media/"+name, strings.NewReader("ISO"))
		req.Header.Set("Content-Type", ctype)
		resp, err := c.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		return resp.StatusCode
	}
	if code := put("debian.iso", "text/plain"); code != 415 {
		t.Errorf("не тот тип: %d", code)
	}
	if code := put("..%2Fevil.iso", "application/octet-stream"); code != 400 && code != 404 {
		t.Errorf("выход из папки: %d", code)
	}
	if code := put("debian.iso", "application/octet-stream"); code != 204 {
		t.Fatalf("загрузка: %d", code)
	}
	if code, body := call(t, c, "GET", u+"/api/media", ""); code != 200 || !strings.Contains(body, `"name":"debian.iso","size":3`) {
		t.Fatalf("список: %d %s", code, body)
	}
	req, _ := http.NewRequest("DELETE", u+"/api/media/debian.iso", nil)
	req.Header.Set("Content-Type", "application/json")
	if resp, err := c.Do(req); err != nil || resp.StatusCode != 204 {
		t.Fatalf("удаление: %v %v", err, resp)
	}
}

// TestKVMDemo поднимает экран заглушки и проверяет, что через WebSocket приходит приветствие VNC.
func TestKVMDemo(t *testing.T) {
	for _, b := range []string{"Xvfb", "x11vnc", "xclock"} {
		if _, err := exec.LookPath(b); err != nil {
			t.Skip("нет " + b)
		}
	}
	stack := kvm.NewStack(kvm.Config{Dir: t.TempDir(), Display: 192, VNCPort: 15992})
	t.Cleanup(stack.Stop)
	srv, c := newTestServerOpt(t, "", func(o *app.Options) { o.KVM = stack })
	u := srv.URL
	login(t, c, u)

	if code, body := call(t, c, "POST", u+"/api/kvm/start", "{}"); code != 200 || !strings.Contains(body, `"running":true`) {
		t.Fatalf("запуск: %d %s", code, body)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	ws, _, err := websocket.Dial(ctx, "ws"+strings.TrimPrefix(u, "http")+"/api/kvm/vnc",
		&websocket.DialOptions{HTTPClient: c, Subprotocols: []string{"binary"}, HTTPHeader: http.Header{"Origin": {u}}})
	if err != nil {
		t.Fatal(err)
	}
	defer ws.CloseNow()
	_, hello, err := ws.Read(ctx)
	if err != nil || !strings.HasPrefix(string(hello), "RFB ") {
		t.Fatalf("приветствие VNC: %q %v", hello, err)
	}
	if code, _ := call(t, c, "POST", u+"/api/kvm/stop", "{}"); code != 204 {
		t.Fatalf("остановка: %d", code)
	}
}
