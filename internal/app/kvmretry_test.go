package app

import (
	"context"
	"errors"
	"testing"
	"time"

	"bmc-panel/internal/kvm"
)

func fps(n int) *int { return &n }

func TestRetryLoop(t *testing.T) {
	noFrames := kvm.Status{Running: true, NoFrames: true, FPS: fps(0)}
	frames := kvm.Status{Running: true, FPS: fps(3)}
	waiting := kvm.Status{Running: true} // клиент только что запущен, ждём первых кадров
	yes := func() bool { return true }

	t.Run("кадры пошли со второй попытки", func(t *testing.T) {
		seq := []kvm.Status{waiting, noFrames, waiting, noFrames, frames}
		i, tries := 0, 0
		status := func() kvm.Status { s := seq[min(i, len(seq)-1)]; i++; return s }
		gaveUp := retryLoop(context.Background(), time.Millisecond, 5, status, yes, func(int) error { tries++; return nil })
		if gaveUp || tries != 2 {
			t.Fatalf("сдался=%v попыток=%d, ждали false и 2", gaveUp, tries)
		}
	})
	t.Run("попытки кончились", func(t *testing.T) {
		tries := 0
		gaveUp := retryLoop(context.Background(), time.Millisecond, 3, func() kvm.Status { return noFrames }, yes,
			func(n int) error { tries = n; return nil })
		if !gaveUp || tries != 3 {
			t.Fatalf("сдался=%v попыток=%d, ждали true и 3", gaveUp, tries)
		}
	})
	t.Run("человек выключил экран", func(t *testing.T) {
		tries := 0
		gaveUp := retryLoop(context.Background(), time.Millisecond, 5, func() kvm.Status { return noFrames },
			func() bool { return tries < 1 }, func(int) error { tries++; return nil })
		if gaveUp || tries != 1 {
			t.Fatalf("сдался=%v попыток=%d, ждали false и 1", gaveUp, tries)
		}
	})
	t.Run("клиент упал", func(t *testing.T) {
		gaveUp := retryLoop(context.Background(), time.Millisecond, 5, func() kvm.Status { return kvm.Status{} }, yes,
			func(int) error { t.Fatal("упавший клиент не перезапускаем"); return nil })
		if gaveUp {
			t.Fatal("упавший клиент — не исчерпанные попытки")
		}
	})
	t.Run("перезапуск не удался", func(t *testing.T) {
		gaveUp := retryLoop(context.Background(), time.Millisecond, 5, func() kvm.Status { return noFrames }, yes,
			func(int) error { return errors.New("веб BMC не отвечает") })
		if !gaveUp {
			t.Fatal("после ошибки запуска дальше не пробуем")
		}
	})
}
