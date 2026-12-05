package kvm

import (
	"archive/zip"
	"bytes"
	"context"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"testing"
	"time"
)

func TestParseJNLP(t *testing.T) {
	b, err := os.ReadFile("testdata/jviewer.jnlp")
	if err != nil {
		t.Fatal(err)
	}
	l, err := ParseJNLP(b)
	if err != nil {
		t.Fatal(err)
	}
	// Настоящий файл BMC RD450x (прошивка 2.36): main-class нет, два jar, родная библиотека записана дважды.
	if l.MainClass != "" {
		t.Errorf("main-class %q", l.MainClass)
	}
	if !slices.Equal(l.Jars, []string{"https://192.0.2.107:443/Java/release/JViewer.jar", "https://192.0.2.107:443/Java/release/JViewer-SOC.jar"}) {
		t.Errorf("jars %v", l.Jars)
	}
	if !slices.Equal(l.Native, []string{"https://192.0.2.107:443/Java/release/Linux_x86_64.jar"}) {
		t.Errorf("native %v", l.Native)
	}
	if len(l.Args) < 10 || l.Args[3] != "192.0.2.107" || l.Args[9] != "7582" {
		t.Errorf("args %v", l.Args)
	}
}

func TestParseJNLPBroken(t *testing.T) {
	if _, err := ParseJNLP([]byte("<html>Login</html>")); err == nil {
		t.Error("страница входа вместо файла запуска должна давать ошибку")
	}
}

func TestPrepare(t *testing.T) {
	var zbuf bytes.Buffer
	zw := zip.NewWriter(&zbuf)
	for _, n := range []string{"lib/libjavacdromwrapper.so", "META-INF/MANIFEST.MF"} {
		w, _ := zw.Create(n)
		_, _ = w.Write([]byte("x"))
	}
	_ = zw.Close()
	var jbuf bytes.Buffer
	jw := zip.NewWriter(&jbuf)
	w, _ := jw.Create("META-INF/MANIFEST.MF")
	_, _ = w.Write([]byte("Manifest-Version: 1.0\r\nMain-Class: com.ami.kvm.jviewer.JViewer\r\n"))
	_ = jw.Close()
	files := map[string][]byte{"https://h/Java/release/JViewer.jar": jbuf.Bytes(), "https://h/Java/release/Linux_x86_64.jar": zbuf.Bytes()}
	fetch := func(_ context.Context, u string) ([]byte, error) { return files[u], nil }

	dir := t.TempDir()
	s := NewStack(Config{Dir: dir, Java: "java"})
	args, err := s.prepare(context.Background(), Launch{
		Jars: []string{"https://h/Java/release/JViewer.jar"}, Native: []string{"https://h/Java/release/Linux_x86_64.jar"},
		Args: []string{"-hostname", "h"}, Props: map[string]string{},
	}, fetch)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := os.Stat(filepath.Join(dir, "native", "libjavacdromwrapper.so")); err != nil {
		t.Error("родная библиотека не распакована")
	}
	if _, err := os.Stat(filepath.Join(dir, "classes", "META-INF", "MANIFEST.MF")); err != nil {
		t.Error("классы не распакованы")
	}
	if _, err := os.Stat(filepath.Join(dir, "native", "MANIFEST.MF")); err == nil {
		t.Error("распаковано лишнее")
	}
	want := []string{"-Djava.library.path=" + filepath.Join(dir, "native"), "-Djava.security.properties=" + filepath.Join(dir, "java.security"),
		"-Djdk.tls.client.protocols=TLSv1,TLSv1.1,TLSv1.2", "-cp", filepath.Join(dir, "classes"), "com.ami.kvm.jviewer.JViewer", "-hostname", "h"}
	if !slices.Equal(args, want) {
		t.Errorf("args\n%v\n%v", args, want)
	}
}

// TestDemoStack поднимает настоящую связку с тестовым окном, если на машине есть Xvfb и x11vnc.
func TestDemoStack(t *testing.T) {
	for _, b := range []string{"Xvfb", "x11vnc", "xclock"} {
		if _, err := exec.LookPath(b); err != nil {
			t.Skip("нет " + b)
		}
	}
	s := NewStack(Config{Dir: t.TempDir(), Display: 191, VNCPort: 15991})
	if err := s.Start(context.Background(), nil, nil); err != nil {
		t.Fatal(err, s.Status().Log)
	}
	defer s.Stop()
	if st := s.Status(); !st.Running || !st.Demo {
		t.Errorf("status %+v", st)
	}
}

func TestUnzipAllRejectsEscape(t *testing.T) {
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	w, _ := zw.Create("../evil.class")
	_, _ = w.Write([]byte("x"))
	_ = zw.Close()
	if err := unzipAll(buf.Bytes(), t.TempDir()); err == nil {
		t.Error("путь с .. должен отклоняться")
	}
}

func TestClipFor(t *testing.T) {
	cases := []struct {
		w, h   int
		chrome bool
		want   string
	}{
		{1024, 859, false, "1021x768+1+59"}, // разрешение сервера 1024×768
		{1024, 859, true, "1024x859+0+0"},
		{150, 120, false, "150x120+0+0"}, // окно ещё не развернулось
	}
	for _, c := range cases {
		if got := clipFor(c.w, c.h, c.chrome); got != c.want {
			t.Errorf("clipFor(%d, %d, %v) = %s, ждали %s", c.w, c.h, c.chrome, got, c.want)
		}
	}
}

func TestParseFPS(t *testing.T) {
	cases := map[string]int{
		"JViewer [192.0.2.107] - 12 fps": 12,
		"JViewer [192.0.2.107] - 0 fps":  0,
		"JViewer [null] - 0 fps":         0,
		"xclock":                         -1,
	}
	for in, want := range cases {
		if got := parseFPS(in); got != want {
			t.Errorf("parseFPS(%q) = %d, хотели %d", in, got, want)
		}
	}
}

// Неподвижный экран после первого кадра — не «нет кадров»: BMC шлёт кадры только при изменениях.
func TestNoFramesOnlyBeforeFirstFrame(t *testing.T) {
	s := NewStack(Config{})
	s.running = true
	s.since = time.Now().Add(-2 * noFramesAfter)
	s.fps = 0
	if !s.Status().NoFrames {
		t.Fatal("ни одного кадра за 50 с — должно быть noFrames")
	}
	s.frameAt = time.Now().Add(-2 * noFramesAfter) // кадр был давно, дальше картинка стоит
	if s.Status().NoFrames {
		t.Fatal("после первого кадра неподвижный экран — не noFrames")
	}
}

// Первый кадр узнаём и по размеру окна: на неподвижном экране счётчик в заголовке стоит на 0.
func TestFirstFrameByWindowSize(t *testing.T) {
	s := NewStack(Config{})
	s.noteWindow(idleW, idleH, "JViewer [192.0.2.107] - 0 fps")
	if !s.frameAt.IsZero() {
		t.Fatal("окно на размере по умолчанию и 0 к/с — кадров ещё не было")
	}
	s.noteWindow(1024, 859, "JViewer [192.0.2.107] - 0 fps")
	if s.frameAt.IsZero() {
		t.Fatal("окно подстроилось под экран сервера — первый кадр пришёл")
	}
	at := s.frameAt
	s.noteWindow(1024, 859, "JViewer [192.0.2.107] - 0 fps")
	if s.frameAt != at {
		t.Fatal("неподвижный экран не должен сдвигать время последнего кадра")
	}
}

// Без ifconfig JViewer не просит видео — панель не запускает его и говорит почему.
func TestStartNeedsIfconfig(t *testing.T) {
	t.Setenv("PATH", t.TempDir())
	s := NewStack(Config{Dir: t.TempDir()})
	err := s.start(context.Background(), &Launch{}, nil)
	if err == nil || err.Error() != errNoIfconfig {
		t.Fatalf("ждали ошибку про ifconfig, получили %v", err)
	}
}
