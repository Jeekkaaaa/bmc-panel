package kvm

import (
	"fmt"
	"os"
	"os/exec"
	"regexp"
	"strconv"
	"strings"
	"time"
)

// Окно JViewer меньше виртуального экрана и меняет размер вместе с разрешением сервера
// (BIOS, загрузчик, ОС). x11vnc на ходу обрезает картинку (-R clip), noVNC подхватывает
// новый размер. По умолчанию в браузер идёт только картинка сервера, без меню, кнопок и
// строки состояния JViewer; «меню клиента» показывает окно целиком.
// Сам экран Xvfb не уменьшаем: JViewer подгоняет окно под экран и потом уже не растёт.

// Рамка вокруг картинки сервера в окне JViewer, прошивка 2.36 (замерено по пикселям 04.12.2026):
// сверху меню и панель кнопок, снизу строка состояния, по бокам рамка.
const (
	chromeTop    = 59
	chromeBottom = 32
	chromeLeft   = 1
	chromeRight  = 2
)

// clipFor — какую часть экрана отдавать: окно целиком или только картинку сервера.
func clipFor(w, h int, chrome bool) string {
	vw, vh := w-chromeLeft-chromeRight, h-chromeTop-chromeBottom
	if chrome || vw < 200 || vh < 150 {
		return fmt.Sprintf("%dx%d+0+0", w, h)
	}
	return fmt.Sprintf("%dx%d+%d+%d", vw, vh, chromeLeft, chromeTop)
}

// fitLoop раз в 2 секунды сверяет обрезку с окном, пока жив запуск gen.
func (s *Stack) fitLoop(gen int, display, window string) {
	env := append(os.Environ(), "DISPLAY="+display)
	cur := ""
	for {
		s.mu.Lock()
		alive := s.gen == gen && s.running
		chrome := s.chrome
		s.mu.Unlock()
		if !alive {
			return
		}
		w, h, title, ok := windowInfo(env, window)
		if ok {
			s.noteWindow(w, h, title)
		}
		if ok && w >= 200 && h >= 150 {
			clip := clipFor(min(w, s.cfg.Width), min(h, s.cfg.Height), chrome)
			if clip != cur {
				if _, err := run(env, "x11vnc", "-display", display, "-R", "clip:"+clip); err == nil {
					cur = clip
				}
			}
		}
		select {
		case <-s.kick:
		case <-time.After(2 * time.Second):
		}
	}
}

// SetChrome показывает или прячет меню и кнопки JViewer.
func (s *Stack) SetChrome(on bool) {
	s.mu.Lock()
	s.chrome = on
	s.mu.Unlock()
	select {
	case s.kick <- struct{}{}:
	default:
	}
}

// fpsRe — счётчик кадров в заголовке окна JViewer: «JViewer [192.0.2.107] - 12 fps».
var fpsRe = regexp.MustCompile(`- (\d+) fps`)

// parseFPS достаёт кадры в секунду из заголовка; -1 — в заголовке их нет.
func parseFPS(title string) int {
	m := fpsRe.FindStringSubmatch(title)
	if m == nil {
		return -1
	}
	n, _ := strconv.Atoi(m[1])
	return n
}

// Пока видео нет, окно JViewer стоит на размере по умолчанию. С первым кадром оно подстраивается
// под экран сервера (1024×768 → 1024×859 вместе с меню). Счётчик в заголовке на неподвижном
// экране показывает 0, поэтому первый кадр узнаём и по размеру окна.
const idleW, idleH = 800, 600

// noteWindow запоминает, когда от BMC последний раз шли кадры: по счётчику в заголовке или
// по тому, что окно ушло с размера по умолчанию.
func (s *Stack) noteWindow(w, h int, title string) {
	n := parseFPS(title)
	s.mu.Lock()
	defer s.mu.Unlock()
	s.fps = n
	if n > 0 || (s.frameAt.IsZero() && (w != idleW || h != idleH)) {
		s.frameAt = time.Now()
	}
}

func windowInfo(env []string, name string) (w, h int, title string, ok bool) {
	out, err := run(env, "xdotool", "search", "--name", name)
	if err != nil {
		return 0, 0, "", false
	}
	ids := strings.Fields(out)
	if len(ids) == 0 {
		return 0, 0, "", false
	}
	title, _ = run(env, "xdotool", "getwindowname", ids[0])
	title = strings.TrimSpace(title)
	g, err := run(env, "xdotool", "getwindowgeometry", "--shell", ids[0])
	if err != nil {
		return 0, 0, title, false
	}
	for _, line := range strings.Split(g, "\n") {
		if v, found := strings.CutPrefix(line, "WIDTH="); found {
			w, _ = strconv.Atoi(v)
		}
		if v, found := strings.CutPrefix(line, "HEIGHT="); found {
			h, _ = strconv.Atoi(v)
		}
	}
	return w, h, title, w > 0 && h > 0
}

// topWindows — окна клиента с заголовком (JViewer, а у заглушки xclock): их просим закрыться.
func topWindows(env []string) []uint32 {
	out, _ := run(env, "xdotool", "search", "--name", `^(JViewer|xclock)`)
	var ids []uint32
	for _, f := range strings.Fields(out) {
		if n, err := strconv.ParseUint(f, 10, 32); err == nil {
			ids = append(ids, uint32(n))
		}
	}
	return ids
}

func run(env []string, name string, args ...string) (string, error) {
	c := exec.Command(name, args...)
	c.Env = env
	out, err := c.Output()
	return string(out), err
}
