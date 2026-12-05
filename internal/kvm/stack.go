package kvm

import (
	"archive/zip"
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"net"
	"os"
	"os/exec"
	"path"
	"path/filepath"
	"strconv"
	"strings"
	"sync"
	"syscall"
	"time"
)

// Fetch скачивает файл клиента с BMC (с сессией BMC, если она нужна).
type Fetch func(ctx context.Context, url string) ([]byte, error)

// Config — где и чем запускать.
type Config struct {
	Dir     string // рабочая папка: jar, родные библиотеки, журналы процессов
	Display int    // номер виртуального экрана Xvfb
	VNCPort int    // порт x11vnc, слушает только 127.0.0.1
	Java    string // путь к java; JViewer старый, если с новой Java не пойдёт — указать Java 8
	Width   int
	Height  int
}

// Status — состояние для интерфейса.
type Status struct {
	Running bool      `json:"running"`
	Demo    bool      `json:"demo"`   // заглушка: вместо JViewer тестовое окно
	Chrome  bool      `json:"chrome"` // видны меню и кнопки JViewer
	Since   time.Time `json:"since,omitzero"`
	Error   string    `json:"error"`
	Log     string    `json:"log"`           // хвост вывода Java, если клиент упал
	FPS     *int      `json:"fps,omitempty"` // кадров в секунду по заголовку JViewer; nil — неизвестно
	// NoFrames — клиент работает дольше noFramesAfter, а от BMC не пришло ни одного кадра.
	// BMC шлёт кадры только при изменениях картинки: неподвижный экран после первого кадра — норма.
	NoFrames bool `json:"noFrames"`
	// Retry — какая по счёту попытка перезапуска клиента идёт (из RetryMax); заполняет панель.
	Retry    int  `json:"retry,omitempty"`
	RetryMax int  `json:"retryMax,omitempty"`
	Retrying bool `json:"retrying,omitempty"` // клиент перезапускается: экран выключен ненадолго
	Watching bool `json:"watching,omitempty"` // панель ждёт кадров и перезапустит клиент, если их не будет
	GaveUp   bool `json:"gaveUp,omitempty"`   // все попытки кончились, кадров нет
	Disabled bool `json:"disabled,omitempty"` // экран выключен в настройках панели (KVM=0)
}

// noFramesAfter — сколько ждать первых кадров, прежде чем сказать, что BMC их не присылает.
const noFramesAfter = 25 * time.Second

const errNoIfconfig = "нет программы ifconfig (пакет net-tools): без неё клиент KVM не получает видео"

// Stack — одна связка Xvfb + клиент + x11vnc. Одновременно работает не больше одной.
type Stack struct {
	cfg Config

	mu      sync.Mutex
	procs   []*exec.Cmd
	running bool
	demo    bool
	since   time.Time
	fps     int       // кадров в секунду по заголовку окна; -1 — неизвестно
	frameAt time.Time // когда последний раз шли кадры; нулевое — кадров ещё не было
	err     string
	gen     int // номер запуска: старый сторож не трогает новый запуск
	chrome  bool
	kick    chan struct{}
}

func NewStack(cfg Config) *Stack {
	if cfg.Width == 0 {
		// Наибольший размер; экран сразу подгоняется под окно JViewer (fit.go).
		cfg.Width, cfg.Height = 2048, 1600
	}
	if cfg.Java == "" {
		cfg.Java = "java"
	}
	return &Stack{cfg: cfg, kick: make(chan struct{}, 1)}
}

// Addr — куда подключаться к VNC.
func (s *Stack) Addr() string { return "127.0.0.1:" + strconv.Itoa(s.cfg.VNCPort) }

func (s *Stack) Status() Status {
	s.mu.Lock()
	defer s.mu.Unlock()
	st := Status{Running: s.running, Demo: s.demo, Chrome: s.chrome, Error: s.err}
	if s.running {
		st.Since = s.since
		if s.fps >= 0 {
			fps := s.fps
			st.FPS = &fps
		}
		st.NoFrames = !s.demo && time.Since(s.since) > noFramesAfter && s.frameAt.IsZero()
	}
	if s.err != "" {
		st.Log = tail(filepath.Join(s.cfg.Dir, "client.log"), 2000)
	}
	return st
}

// Dir — рабочая папка экрана.
func (s *Stack) Dir() string { return s.cfg.Dir }

// Start запускает связку. l == nil — заглушка: вместо JViewer тестовое окно (xclock).
func (s *Stack) Start(ctx context.Context, l *Launch, fetch Fetch) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.running {
		return nil
	}
	s.err = ""
	if err := s.start(ctx, l, fetch); err != nil {
		s.stopLocked()
		s.err = err.Error()
		return err
	}
	s.running, s.demo, s.since = true, l == nil, time.Now()
	s.fps, s.frameAt = -1, time.Time{}
	return nil
}

func (s *Stack) start(ctx context.Context, l *Launch, fetch Fetch) error {
	if err := os.MkdirAll(s.cfg.Dir, 0o700); err != nil {
		return err
	}
	var client []string
	if l == nil {
		client = []string{"xclock", "-update", "1", "-geometry", "480x480+80+80"}
	} else {
		// JViewer узнаёт адрес сетевой карты через `ifconfig -a`. Без ifconfig он подключается
		// к BMC, но видео так и не просит: окно чёрное, кнопки серые.
		if _, err := exec.LookPath("ifconfig"); err != nil {
			return errors.New(errNoIfconfig)
		}
		args, err := s.prepare(ctx, *l, fetch)
		if err != nil {
			return err
		}
		client = append([]string{s.cfg.Java}, args...)
	}

	disp := ":" + strconv.Itoa(s.cfg.Display)
	sock := fmt.Sprintf("/tmp/.X11-unix/X%d", s.cfg.Display)
	_ = os.Remove(sock) // остаток от упавшего запуска
	_ = os.Remove(fmt.Sprintf("/tmp/.X%d-lock", s.cfg.Display))
	geom := fmt.Sprintf("%dx%dx24", s.cfg.Width, s.cfg.Height)
	if err := s.spawn("xvfb.log", nil, "Xvfb", disp, "-screen", "0", geom, "-nolisten", "tcp", "-nolisten", "unix", "-listen", "unix"); err != nil {
		return fmt.Errorf("Xvfb: %w", err)
	}
	if err := waitFor(5*time.Second, func() bool { return xready(s.cfg.Display) }); err != nil {
		return fmt.Errorf("виртуальный экран не поднялся")
	}
	env := []string{"DISPLAY=" + disp}
	if err := s.spawn("client.log", env, client[0], client[1:]...); err != nil {
		return fmt.Errorf("клиент KVM: %w", err)
	}
	if err := s.spawn("vnc.log", env, "x11vnc", "-display", disp, "-rfbport", strconv.Itoa(s.cfg.VNCPort),
		"-localhost", "-forever", "-shared", "-nopw", "-noxdamage", "-quiet",
		"-skip_lockkeys"); err != nil { // Caps Lock из браузера не пускаем: регистр задаёт клавиатура человека (xkb.go)
		return fmt.Errorf("x11vnc: %w", err)
	}
	if err := waitFor(10*time.Second, func() bool {
		c, err := net.DialTimeout("tcp", s.Addr(), 300*time.Millisecond)
		if err == nil {
			c.Close()
		}
		return err == nil
	}); err != nil {
		return fmt.Errorf("VNC не поднялся на %s", s.Addr())
	}
	s.gen++
	gen := s.gen
	for _, c := range s.procs {
		go s.watch(gen, c)
	}
	if l != nil {
		go s.fitLoop(gen, disp, `^JViewer \[`)
		go s.capsLoop(gen, append(os.Environ(), env...))
	}
	return nil
}

// prepare скачивает jar и родные библиотеки и собирает аргументы java.
func (s *Stack) prepare(ctx context.Context, l Launch, fetch Fetch) ([]string, error) {
	jars := filepath.Join(s.cfg.Dir, "jars")
	native := filepath.Join(s.cfg.Dir, "native")
	classes := filepath.Join(s.cfg.Dir, "classes")
	for _, d := range []string{jars, native, classes} {
		_ = os.RemoveAll(d)
		if err := os.MkdirAll(d, 0o700); err != nil {
			return nil, err
		}
	}
	var cp []string
	for _, u := range l.Jars {
		b, err := fetch(ctx, u)
		if err != nil {
			return nil, fmt.Errorf("скачать %s: %w", path.Base(u), err)
		}
		f := filepath.Join(jars, safeName(u))
		if err := os.WriteFile(f, b, 0o600); err != nil {
			return nil, err
		}
		// JViewer перебирает свои языки по пакету. Внутри jar он берёт все классы подряд
		// и падает (IndexOutOfBoundsException в getSupportedLocales), а в папке смотрит
		// только нужный пакет. Поэтому классы запускаются распакованными.
		if err := unzipAll(b, classes); err != nil {
			return nil, fmt.Errorf("распаковать %s: %w", path.Base(u), err)
		}
		cp = append(cp, f)
	}
	for _, u := range l.Native {
		b, err := fetch(ctx, u)
		if err != nil {
			return nil, fmt.Errorf("скачать %s: %w", path.Base(u), err)
		}
		if err := unzipLibs(b, native); err != nil {
			return nil, fmt.Errorf("распаковать %s: %w", path.Base(u), err)
		}
	}
	sec := filepath.Join(s.cfg.Dir, "java.security")
	if err := os.WriteFile(sec, []byte(legacyTLS), 0o600); err != nil {
		return nil, err
	}
	args := []string{"-Djava.library.path=" + native, "-Djava.security.properties=" + sec,
		"-Djdk.tls.client.protocols=TLSv1,TLSv1.1,TLSv1.2"}
	for k, v := range l.Props {
		args = append(args, "-D"+k+"="+v)
	}
	main := l.MainClass
	if main == "" {
		// Как Java Web Start: без main-class в файле запуска класс берётся из манифеста первого jar.
		m, err := manifestMain(cp[0])
		if err != nil {
			return nil, err
		}
		main = m
	}
	args = append(args, "-cp", classes, main)
	return append(args, l.Args...), nil
}

// legacyTLS — настройки безопасности только для процесса JViewer. Порт KVM 7582 в прошивке 2.36
// говорит лишь на TLS 1.0 (проверено openssl), а Java 21 его запрещает: JViewer пишет «Connection failed!».
// Здесь из запретов убран TLSv1/TLSv1.1, остальные запреты по умолчанию оставлены.
const legacyTLS = `jdk.tls.disabledAlgorithms=SSLv3, RC4, DES, MD5withRSA, DH keySize < 1024, EC keySize < 224, 3DES_EDE_CBC, anon, NULL
jdk.certpath.disabledAlgorithms=MD2, MD5, RSA keySize < 1024
`

// manifestMain читает Main-Class из META-INF/MANIFEST.MF.
func manifestMain(jar string) (string, error) {
	zr, err := zip.OpenReader(jar)
	if err != nil {
		return "", fmt.Errorf("%s: %w", filepath.Base(jar), err)
	}
	defer zr.Close()
	for _, f := range zr.File {
		if !strings.EqualFold(f.Name, "META-INF/MANIFEST.MF") {
			continue
		}
		rc, err := f.Open()
		if err != nil {
			return "", err
		}
		b, err := io.ReadAll(io.LimitReader(rc, 1<<20))
		rc.Close()
		if err != nil {
			return "", err
		}
		for _, line := range strings.Split(strings.ReplaceAll(string(b), "\r", ""), "\n") {
			if v, ok := strings.CutPrefix(line, "Main-Class:"); ok {
				return strings.TrimSpace(v), nil
			}
		}
	}
	return "", fmt.Errorf("%s: в манифесте нет Main-Class", filepath.Base(jar))
}

func safeName(u string) string {
	n := path.Base(strings.SplitN(u, "?", 2)[0])
	if n == "" || n == "." || n == "/" {
		n = "client.jar"
	}
	return n
}

// unzipAll распаковывает jar целиком, не выпуская файлы за пределы dir.
func unzipAll(b []byte, dir string) error {
	zr, err := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if err != nil {
		return err
	}
	for _, f := range zr.File {
		name := filepath.Clean(filepath.FromSlash(f.Name))
		if filepath.IsAbs(name) || name == ".." || strings.HasPrefix(name, ".."+string(filepath.Separator)) {
			return fmt.Errorf("недопустимый путь в архиве: %s", f.Name)
		}
		dst := filepath.Join(dir, name)
		if f.FileInfo().IsDir() {
			if err := os.MkdirAll(dst, 0o700); err != nil {
				return err
			}
			continue
		}
		if err := os.MkdirAll(filepath.Dir(dst), 0o700); err != nil {
			return err
		}
		rc, err := f.Open()
		if err != nil {
			return err
		}
		data, err := io.ReadAll(io.LimitReader(rc, 64<<20))
		rc.Close()
		if err != nil {
			return err
		}
		if err := os.WriteFile(dst, data, 0o600); err != nil {
			return err
		}
	}
	return nil
}

// unzipLibs достаёт из jar только родные библиотеки (.so), без подпапок.
func unzipLibs(b []byte, dir string) error {
	zr, err := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if err != nil {
		return err
	}
	for _, f := range zr.File {
		name := filepath.Base(f.Name)
		if f.FileInfo().IsDir() || !strings.HasSuffix(name, ".so") {
			continue
		}
		rc, err := f.Open()
		if err != nil {
			return err
		}
		data, err := io.ReadAll(io.LimitReader(rc, 64<<20))
		rc.Close()
		if err != nil {
			return err
		}
		if err := os.WriteFile(filepath.Join(dir, name), data, 0o700); err != nil {
			return err
		}
	}
	return nil
}

func (s *Stack) spawn(logName string, env []string, name string, args ...string) error {
	logf, err := os.Create(filepath.Join(s.cfg.Dir, logName))
	if err != nil {
		return err
	}
	c := exec.Command(name, args...)
	c.Env = append(os.Environ(), env...)
	c.Stdout, c.Stderr = logf, logf
	c.SysProcAttr = &syscall.SysProcAttr{Setpgid: true}
	if err := c.Start(); err != nil {
		logf.Close()
		return err
	}
	logf.Close() // дескриптор уже у процесса
	s.procs = append(s.procs, c)
	return nil
}

// watch: если любой процесс связки завершился сам, гасим всю связку.
func (s *Stack) watch(gen int, c *exec.Cmd) {
	err := c.Wait()
	s.mu.Lock()
	defer s.mu.Unlock()
	if gen != s.gen || !s.running {
		return
	}
	msg := fmt.Sprintf("%s завершился", filepath.Base(c.Path))
	if err != nil {
		msg += ": " + err.Error()
	}
	s.err = msg
	s.stopLocked()
}

// Stop гасит связку.
func (s *Stack) Stop() {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.stopLocked()
}

func (s *Stack) stopLocked() {
	s.gen++
	s.closeClient()
	for i := len(s.procs) - 1; i >= 0; i-- {
		c := s.procs[i]
		if c.Process != nil {
			_ = syscall.Kill(-c.Process.Pid, syscall.SIGTERM)
		}
	}
	procs := s.procs
	s.procs, s.running = nil, false
	go func() {
		time.Sleep(3 * time.Second)
		for _, c := range procs {
			if c.Process != nil {
				_ = syscall.Kill(-c.Process.Pid, syscall.SIGKILL)
			}
		}
	}()
}

// clientGrace — сколько ждём, пока JViewer сам закроет сеанс на BMC и выйдет.
const clientGrace = 6 * time.Second

// closeClient просит окно клиента закрыться (WM_DELETE_WINDOW) и ждёт выхода процесса.
// JViewer при этом останавливает видео на BMC; не вышел за clientGrace — дальше SIGTERM.
// Процесс подбирает watch (c.Wait), поэтому выход видно по kill(pid, 0) == ESRCH.
func (s *Stack) closeClient() {
	if len(s.procs) < 2 || s.procs[1].Process == nil {
		return
	}
	pid := s.procs[1].Process.Pid
	env := []string{"DISPLAY=:" + strconv.Itoa(s.cfg.Display)}
	if err := closeWindows(s.cfg.Display, topWindows(env)); err != nil {
		return
	}
	_ = waitFor(clientGrace, func() bool { return syscall.Kill(pid, 0) == syscall.ESRCH })
}

func waitFor(d time.Duration, ok func() bool) error {
	end := time.Now().Add(d)
	for time.Now().Before(end) {
		if ok() {
			return nil
		}
		time.Sleep(100 * time.Millisecond)
	}
	return errors.New("тайм-аут")
}

func tail(file string, n int64) string {
	f, err := os.Open(file)
	if err != nil {
		return ""
	}
	defer f.Close()
	if st, err := f.Stat(); err == nil && st.Size() > n {
		_, _ = f.Seek(st.Size()-n, io.SeekStart)
	}
	b, _ := io.ReadAll(f)
	return string(b)
}
