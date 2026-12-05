// bmc-panel — панель управления BMC сервера RD450x.
//
//	bmc-panel                 запустить панель (настройки — из окружения, см. README)
//	bmc-panel hash-password   получить bcrypt для PANEL_PASSWORD_HASH (пароль читается из stdin)
//	bmc-panel totp-secret     сгенерировать PANEL_TOTP_SECRET
//	bmc-panel totp-off        выключить одноразовые коды, включённые в панели (телефон потерян)
//	bmc-panel version         версия сборки
package main

import (
	"bufio"
	"cmp"
	"context"
	"crypto/rand"
	"encoding/base32"
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"sync/atomic"
	"syscall"
	"time"

	"golang.org/x/crypto/bcrypt"

	"bmc-panel/internal/api"
	"bmc-panel/internal/app"
	"bmc-panel/internal/bmc"
	"bmc-panel/internal/bmc/fake"
	"bmc-panel/internal/bmc/ipmitool"
	"bmc-panel/internal/bmc/megarac"
	"bmc-panel/internal/bmc/web"
	"bmc-panel/internal/kvm"
	"bmc-panel/internal/platform/config"
	"bmc-panel/internal/platform/store"
	"bmc-panel/internal/platform/update"
	webui "bmc-panel/web"
)

// version задаётся при сборке выпуска: -ldflags "-X main.version=v1.0.0".
var version = "dev"

// errRestart — run завершился, чтобы панель перезапустилась новым файлом после обновления.
var errRestart = errors.New("перезапуск")

// defaultUpdateURL — откуда брать выпуски; UPDATE_URL=off выключает обновления из панели.
const defaultUpdateURL = "https://api.github.com/repos/Jeekkaaaa/bmc-panel"

func main() {
	if len(os.Args) > 1 {
		if err := tool(os.Args[1]); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}
	log := slog.New(slog.NewTextHandler(os.Stderr, nil))
	if err := run(log); errors.Is(err, errRestart) {
		// Ненулевой код: systemd (Restart=on-failure) поднимет уже новый файл.
		log.Info("перезапуск после обновления")
		os.Exit(75)
	} else if err != nil {
		log.Error("панель остановлена", "err", err)
		os.Exit(1)
	}
}

func tool(name string) error {
	switch name {
	case "hash-password":
		line, err := bufio.NewReader(os.Stdin).ReadString('\n')
		if err != nil && line == "" {
			return err
		}
		h, err := bcrypt.GenerateFromPassword([]byte(strings.TrimRight(line, "\r\n")), 12)
		if err != nil {
			return err
		}
		fmt.Println(string(h))
	case "version":
		fmt.Println(version)
		return nil
	case "totp-secret":
		b := make([]byte, 20)
		_, _ = rand.Read(b)
		fmt.Println(base32.StdEncoding.WithPadding(base32.NoPadding).EncodeToString(b))
	case "totp-off":
		return totpOff()
	default:
		return fmt.Errorf("неизвестная команда %q: hash-password, totp-secret, totp-off, version", name)
	}
	return nil
}

func newBMC(cfg config.Config, cr *creds, host func() string) (bmc.Client, func()) {
	if cfg.Fake {
		return fake.New(), func() {}
	}
	r := ipmitool.NewRunner(func() ipmitool.Target {
		u, p := cr.get()
		return ipmitool.Target{Host: host(), User: u, Password: p}
	})
	w := web.New(func() web.Target { u, p := cr.get(); return web.Target{Host: host(), User: u, Password: p} })
	c := megarac.New(ipmitool.New(r, cfg.LanChannel), w)
	return c, func() {
		ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		c.Close(ctx)
	}
}

func run(log *slog.Logger) error {
	cfg, err := config.Load()
	if err != nil {
		return err
	}
	st, err := store.Open(cfg.DataDir)
	if err != nil {
		return fmt.Errorf("хранилище: %w", err)
	}
	defer st.Close()

	cr := loadCreds(cfg, st)
	opt := app.Options{PanelBMCUser: cr.User, Fake: cfg.Fake, Poll: cfg.Poll, HistoryDays: cfg.HistoryDays, Version: version}
	if u := cmp.Or(os.Getenv("UPDATE_URL"), defaultUpdateURL); u != "off" {
		opt.Updates = update.Source{API: u}
	}
	opt.MediaDir = filepath.Join(cfg.DataDir, "media")
	if cfg.MediaShareHost != "" {
		opt.PanelShare = bmc.MediaShare{Enabled: true, Type: "cifs", Server: cfg.MediaShareHost, Path: cfg.MediaSharePath,
			User: cfg.MediaShareUser, Password: cfg.MediaSharePass}
	}
	if cfg.KVM {
		opt.KVM = kvm.NewStack(kvm.Config{Dir: filepath.Join(cfg.DataDir, "kvm"), Display: cfg.KVMDisplay,
			VNCPort: cfg.KVMVNCPort, Java: cfg.KVMJava})
		defer opt.KVM.Stop()
	}
	var client bmc.Client
	var closeBMC func()
	if cfg.Fake {
		client, closeBMC = newBMC(cfg, cr, nil)
		opt.Host = func() string { return "заглушка" }
		if os.Getenv("BMC_FAKE_DEMO") == "1" { // для снимков экрана: без пометок «заглушка»
			opt.Demo = true
			opt.Host = func() string { return "192.0.2.107" }
		}
		opt.Setup = &fakeSetup{cfg: cfg, creds: cr}
	} else {
		loc := newLocator(cfg, cr, st, log)
		opt.Setup = &realSetup{cfg: cfg, creds: cr, loc: loc}
		if loc.Host() == "" && cr.configured() {
			log.Info("адрес BMC не задан, ищу", "подсети", cfg.BMCSubnets)
			sctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
			if _, err := loc.Rediscover(sctx); err != nil {
				log.Warn("BMC не найден, повторю при опросе", "err", err)
			}
			cancel()
		}
		client, closeBMC = newBMC(cfg, cr, loc.Host)
		opt.Host, opt.Rediscover = loc.Host, loc.Rediscover
	}
	defer closeBMC()
	host := opt.Host()
	panel := app.New(client, st, opt, log)

	auth := &api.Auth{User: cfg.PanelUser, Pass: cfg.PanelPass, Hash: cfg.PanelHash, Secure: cfg.CookieSecure}
	if cfg.TOTPSecret != "" {
		if auth.TOTP, err = api.DecodeSecret(cfg.TOTPSecret); err != nil {
			return fmt.Errorf("PANEL_TOTP_SECRET: %w", err)
		}
	}
	ui, err := fs.Sub(webui.Dist, "dist")
	if err != nil {
		return err
	}

	sigCtx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	ctx, quit := context.WithCancel(sigCtx)
	defer quit()
	var restart atomic.Bool
	panel.SetRestart(func() { restart.Store(true); quit() })
	go panel.Run(ctx)

	srv := &http.Server{Addr: cfg.Listen, Handler: api.New(panel, st, auth, ui, cfg.BasePath, log).Handler(),
		ReadHeaderTimeout: 10 * time.Second}
	go func() {
		<-ctx.Done()
		sctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
		defer cancel()
		_ = srv.Shutdown(sctx)
	}()
	log.Info("панель запущена", "version", version, "listen", cfg.Listen, "base", cfg.BasePath, "bmc", host, "totp", auth.TOTP != nil)
	if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
		return err
	}
	if restart.Load() {
		return errRestart
	}
	return nil
}
