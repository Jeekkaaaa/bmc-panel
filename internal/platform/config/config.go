// Package config читает настройки панели из окружения. Секретов в файлах нет.
package config

import (
	"fmt"
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Listen       string
	BasePath     string // префикс за обратным прокси, например /absproxy/8095; пусто — корень
	DataDir      string
	Fake         bool     // заглушка BMC вместо настоящего
	BMCHost      string   // пусто — найти в BMCSubnets
	KVM          bool     // экран KVM через виртуальный экран и noVNC
	KVMJava      string   // java для JViewer
	KVMDisplay   int      // номер экрана Xvfb
	KVMVNCPort   int      // порт x11vnc на 127.0.0.1
	BMCMAC       string   // MAC выделенного порта BMC; пусто — запомнить при первом подключении
	BMCSubnets   []string // где искать BMC
	BMCUser      string
	BMCPassword  string
	LanChannel   int
	PanelUser    string
	PanelPass    string // открытый пароль (для разработки)
	PanelHash    string // bcrypt — для работы
	TOTPSecret   string // base32, пусто — без второго фактора
	CookieSecure bool
	Poll         time.Duration
	HistoryDays  int
	// Папка образов панели по Samba, с которой BMC сам подключает ISO. Пустой хост — не раздаём.
	MediaShareHost string // адрес панели, как его видит BMC
	MediaSharePath string
	MediaShareUser string
	MediaSharePass string
}

func env(k, def string) string {
	if v, ok := os.LookupEnv(k); ok && v != "" {
		return v
	}
	return def
}

func Load() (Config, error) {
	c := Config{
		Listen:       env("LISTEN", "127.0.0.1:8090"),
		BasePath:     strings.TrimRight(env("BASE_PATH", ""), "/"),
		DataDir:      env("DATA_DIR", "./data"),
		Fake:         env("BMC_FAKE", "") == "1",
		BMCHost:      env("BMC_HOST", ""),
		BMCMAC:       env("BMC_MAC", ""),
		KVM:          env("KVM", "1") == "1",
		KVMJava:      env("KVM_JAVA", "java"),
		BMCSubnets:   strings.Split(env("BMC_SUBNETS", "10.0.0.0/24,192.168.0.0/24"), ","),
		BMCUser:      env("BMC_USER", ""),
		BMCPassword:  env("BMC_PASSWORD", ""),
		PanelUser:    env("PANEL_USER", "admin"),
		PanelPass:    env("PANEL_PASSWORD", ""),
		PanelHash:    env("PANEL_PASSWORD_HASH", ""),
		TOTPSecret:   env("PANEL_TOTP_SECRET", ""),
		CookieSecure: env("COOKIE_SECURE", "1") == "1",

		MediaShareHost: env("MEDIA_SHARE_HOST", ""),
		MediaSharePath: env("MEDIA_SHARE_PATH", "/media"),
		MediaShareUser: env("MEDIA_SHARE_USER", "bmcmedia"),
		MediaSharePass: env("MEDIA_SHARE_PASSWORD", ""),
	}
	var err error
	if c.LanChannel, err = strconv.Atoi(env("BMC_LAN_CHANNEL", "4")); err != nil {
		return c, fmt.Errorf("BMC_LAN_CHANNEL: %w", err)
	}
	if c.Poll, err = time.ParseDuration(env("POLL_INTERVAL", "15s")); err != nil || c.Poll < time.Second {
		return c, fmt.Errorf("POLL_INTERVAL: не меньше 1s")
	}
	if c.HistoryDays, err = strconv.Atoi(env("HISTORY_DAYS", "7")); err != nil || c.HistoryDays < 1 {
		return c, fmt.Errorf("HISTORY_DAYS: целое больше 0")
	}
	if c.KVMDisplay, err = strconv.Atoi(env("KVM_DISPLAY", "77")); err != nil || c.KVMDisplay < 1 {
		return c, fmt.Errorf("KVM_DISPLAY: номер экрана больше 0")
	}
	if c.KVMVNCPort, err = strconv.Atoi(env("KVM_VNC_PORT", "5977")); err != nil || c.KVMVNCPort < 1024 {
		return c, fmt.Errorf("KVM_VNC_PORT: порт от 1024")
	}
	if c.BasePath != "" && !strings.HasPrefix(c.BasePath, "/") {
		return c, fmt.Errorf("BASE_PATH должен начинаться с /")
	}
	// Учётки панели и BMC можно не задавать: тогда их спросит мастер первичной настройки.
	if (c.BMCUser == "") != (c.BMCPassword == "") {
		return c, fmt.Errorf("BMC_USER и BMC_PASSWORD задаются вместе")
	}
	return c, nil
}
