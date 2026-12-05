package app

import (
	"context"
	"log/slog"
	"strconv"
	"time"

	"bmc-panel/internal/kvm"
)

// BMC иногда принимает подключение клиента KVM, но не присылает ни одного кадра, а следующее
// подключение проходит нормально. Поэтому без кадров панель сама перезапускает клиент.
const (
	kvmRetries    = 3                // сколько раз перезапускать клиент: чаще только мешает BMC
	kvmRetryPause = 20 * time.Second // пауза, чтобы BMC отпустил прошлое подключение
)

// kvmWatchEvery — как часто смотреть на кадры; в тестах меньше.
var kvmWatchEvery = 5 * time.Second

// retryLoop перезапускает клиент, пока не пойдут кадры или не кончатся попытки.
// active говорит, не выключил ли человек экран; restart запускает клиент заново (n — номер попытки).
// Возвращает true, если попытки кончились, а кадров нет.
func retryLoop(ctx context.Context, every time.Duration, max int,
	status func() kvm.Status, active func() bool, restart func(n int) error) bool {
	n := 0
	for {
		select {
		case <-ctx.Done():
			return false
		case <-time.After(every):
		}
		if !active() {
			return false
		}
		st := status()
		if !st.Running {
			return false // клиент упал или экран выключили: это видно и без нас
		}
		if st.FPS != nil && *st.FPS > 0 {
			return false // кадры идут
		}
		if !st.NoFrames {
			continue
		}
		if n >= max {
			return true
		}
		n++
		if err := restart(n); err != nil {
			slog.Warn("экран KVM: перезапуск клиента не удался", "попытка", n, "err", err)
			return true
		}
	}
}

// kvmWatch следит за кадрами после включения экрана gen.
func (p *Panel) kvmWatch(gen int) {
	active := func() bool {
		p.kvmMu.Lock()
		defer p.kvmMu.Unlock()
		return p.kvmGen == gen
	}
	restart := func(n int) error {
		p.kvmMu.Lock()
		p.kvmTry = n
		p.kvmMu.Unlock()
		slog.Info("экран KVM: кадров нет, перезапускаю клиент", "попытка", n)
		return p.audit("панель", "kvm.retry", map[string]string{"attempt": strconv.Itoa(n)}, func() error {
			p.opt.KVM.Stop()
			time.Sleep(kvmRetryPause)
			if !active() {
				return nil // экран выключили, пока ждали
			}
			ctx, cancel := context.WithTimeout(context.Background(), time.Minute)
			defer cancel()
			if err := p.kvmLaunch(ctx); err != nil {
				return err
			}
			p.idleCheck()
			return nil
		})
	}
	gaveUp := retryLoop(context.Background(), kvmWatchEvery, kvmRetries, p.opt.KVM.Status, active, restart)
	p.kvmMu.Lock()
	if p.kvmGen == gen {
		p.kvmWatching, p.kvmGaveUp = false, gaveUp
	}
	p.kvmMu.Unlock()
}
