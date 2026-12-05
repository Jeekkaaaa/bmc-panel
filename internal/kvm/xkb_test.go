package kvm

import (
	"fmt"
	"os"
	"os/exec"
	"strconv"
	"syscall"
	"testing"
	"time"
)

// Caps Lock, включённый нажатием (так его включает JViewer), панель снимает запросом XKB.
func TestCapsOff(t *testing.T) {
	for _, bin := range []string{"Xvfb", "xdotool", "xclock"} {
		if _, err := exec.LookPath(bin); err != nil {
			t.Skip(bin + " не установлен")
		}
	}
	const display = 94
	sock := fmt.Sprintf("/tmp/.X11-unix/X%d", display)
	if _, err := os.Stat(sock); err == nil {
		t.Skip("экран :94 занят")
	}
	x := exec.Command("Xvfb", ":"+strconv.Itoa(display), "-screen", "0", "640x480x24", "-nolisten", "tcp")
	if err := x.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = x.Process.Signal(syscall.SIGTERM); _ = x.Wait() }() // SIGTERM: Xvfb убирает свой сокет
	if err := waitFor(5*time.Second, func() bool { return xready(display) }); err != nil {
		t.Fatal("Xvfb не поднялся")
	}
	env := []string{"DISPLAY=:" + strconv.Itoa(display)}
	// Без окна под указателем X-сервер нажатия не обрабатывает; на экране панели это окно JViewer.
	clock := exec.Command("xclock", "-geometry", "300x300+0+0")
	clock.Env = env
	if err := clock.Start(); err != nil {
		t.Fatal(err)
	}
	defer func() { _ = clock.Process.Kill(); _ = clock.Wait() }()
	_ = waitFor(5*time.Second, func() bool { return len(topWindows(env)) > 0 })
	mm := exec.Command("xdotool", "mousemove", "150", "150")
	mm.Env = env
	_ = mm.Run()
	if changed, err := capsOff(display); err != nil || changed {
		t.Fatalf("Caps Lock ещё не нажимали: changed=%v err=%v", changed, err)
	}
	key := exec.Command("xdotool", "key", "Caps_Lock")
	key.Env = env
	if out, err := key.CombinedOutput(); err != nil {
		t.Fatalf("xdotool: %v %s", err, out)
	}
	if changed, err := capsOff(display); err != nil || !changed {
		t.Fatalf("Caps Lock включён — должны были снять: changed=%v err=%v", changed, err)
	}
	if changed, err := capsOff(display); err != nil || changed {
		t.Fatalf("после снятия Caps Lock выключен: changed=%v err=%v", changed, err)
	}
}
