package kvm

import (
	"bytes"
	"fmt"
	"os"
	"os/exec"
	"strconv"
	"syscall"
	"testing"
	"time"
)

// Окно получает WM_DELETE_WINDOW и закрывается само, без сигналов.
func TestCloseWindows(t *testing.T) {
	for _, bin := range []string{"Xvfb", "xclock", "xdotool"} {
		if _, err := exec.LookPath(bin); err != nil {
			t.Skip(bin + " не установлен")
		}
	}
	const display = 93
	sock := fmt.Sprintf("/tmp/.X11-unix/X%d", display)
	if _, err := os.Stat(sock); err == nil {
		t.Skip("экран :93 занят")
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
	clock := exec.Command("xclock")
	clock.Env = env
	var clockErr bytes.Buffer
	clock.Stderr = &clockErr
	if err := clock.Start(); err != nil {
		t.Fatal(err)
	}
	done := make(chan error, 1)
	go func() { done <- clock.Wait() }()
	var wins []uint32
	_ = waitFor(5*time.Second, func() bool { wins = topWindows(env); return len(wins) > 0 })
	if err := closeWindows(display, wins); err != nil {
		_ = clock.Process.Kill()
		t.Fatalf("%v; xclock: %s", err, clockErr.String())
	}
	select {
	case <-done:
	case <-time.After(5 * time.Second):
		_ = clock.Process.Kill()
		t.Fatal("xclock не закрылся по WM_DELETE_WINDOW")
	}
}
