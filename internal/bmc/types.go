// Package bmc описывает, что панель умеет спрашивать у BMC и что получает в ответ.
// Реализации: ipmitool (IPMI по сети), web (внутренний API MegaRAC), fake (заглушка для разработки).
package bmc

import (
	"context"
	"errors"
	"time"
)

// Thresholds — пороги датчика. nil — порог не задан.
type Thresholds struct {
	LNR *float64 `json:"lnr"` // нижний невосстановимый
	LC  *float64 `json:"lc"`  // нижний критический
	LNC *float64 `json:"lnc"` // нижний предупредительный
	UNC *float64 `json:"unc"` // верхний предупредительный
	UC  *float64 `json:"uc"`  // верхний критический
	UNR *float64 `json:"unr"` // верхний невосстановимый
}

// Sensor — аналоговый датчик как его отдаёт BMC, без правил панели.
type Sensor struct {
	Name       string     `json:"name"`
	Value      *float64   `json:"value"`  // nil — нет показаний
	Unit       string     `json:"unit"`   // "degrees C", "RPM", "Volts", "Watts", "Amps", "CFM"
	Status     string     `json:"status"` // ok, nc, cr, nr, na — как в ipmitool
	Thresholds Thresholds `json:"thresholds"`
}

// Chassis — состояние питания и корпуса.
type Chassis struct {
	PowerOn      bool   `json:"powerOn"`
	Policy       string `json:"policy"` // always-on, previous, always-off
	LastEvent    string `json:"lastEvent"`
	Intrusion    bool   `json:"intrusion"`
	DriveFault   bool   `json:"driveFault"`
	FanFault     bool   `json:"fanFault"`
	PowerFault   bool   `json:"powerFault"`
	PowerOnHours int    `json:"powerOnHours"`
}

// Event — запись журнала SEL.
type Event struct {
	ID       int       `json:"id"`
	Time     time.Time `json:"time"` // нулевое — запись до синхронизации часов
	Sensor   string    `json:"sensor"`
	Message  string    `json:"message"`
	Asserted bool      `json:"asserted"`
	Raw      string    `json:"raw"`
}

// SELInfo — заполненность журнала.
type SELInfo struct {
	Entries  int `json:"entries"`
	Capacity int `json:"capacity"`
}

// BootDevice — устройство следующей загрузки.
type BootDevice string

const (
	BootNone  BootDevice = "none"
	BootDisk  BootDevice = "disk"
	BootPXE   BootDevice = "pxe"
	BootCDROM BootDevice = "cdrom"
	BootBIOS  BootDevice = "bios"
)

// BootConfig — переопределение загрузки.
type BootConfig struct {
	Device     BootDevice `json:"device"`
	Persistent bool       `json:"persistent"` // false — только на одну загрузку
	UEFI       bool       `json:"uefi"`
}

// ErrLanMaybeApplied — смена сети оборвалась на шаге, после которого BMC мог уйти на новый адрес.
var ErrLanMaybeApplied = errors.New("связь с BMC оборвалась во время смены адреса")

// LanConfig — сетевые настройки порта BMC.
type LanConfig struct {
	Channel int    `json:"channel"`
	Source  string `json:"source"` // dhcp, static
	IP      string `json:"ip"`
	Mask    string `json:"mask"`
	Gateway string `json:"gateway"`
	MAC     string `json:"mac"`
	VLAN    int    `json:"vlan"` // 0 — выключен
}

// User — учётка IPMI.
type User struct {
	ID        int    `json:"id"`
	Name      string `json:"name"`
	Enabled   bool   `json:"enabled"`
	Privilege string `json:"privilege"` // administrator, operator, user, callback, no access
	IPMI      bool   `json:"ipmi"`
}

// UserChange — что поменять у учётки. nil — не трогать.
type UserChange struct {
	Name      *string `json:"name"`
	Enabled   *bool   `json:"enabled"`
	Privilege *string `json:"privilege"`
	Password  *string `json:"password"`
}

// Service — служба BMC (веб, KVM, носители, SSH).
type Service struct {
	ID      int    `json:"id"`
	Name    string `json:"name"`
	Enabled bool   `json:"enabled"`
	Iface   string `json:"iface"`
	NSPort  int    `json:"nsPort"`  // -1 — нет
	SecPort int    `json:"secPort"` // -1 — нет
	Timeout int    `json:"timeout"` // секунды, -1 — без тайм-аута
}

// NTP — синхронизация времени BMC.
type NTP struct {
	Enabled bool   `json:"enabled"`
	Server1 string `json:"server1"`
	Server2 string `json:"server2"`
}

// Clock — часы BMC.
type Clock struct {
	Time     time.Time `json:"time"`
	Timezone string    `json:"timezone"`
}

// KVMLaunch — что нужно, чтобы запустить родной клиент KVM (JViewer).
// JNLP == nil — у BMC нет клиента (заглушка): панель показывает тестовое окно.
type KVMLaunch struct {
	JNLP  []byte
	Fetch func(ctx context.Context, url string) ([]byte, error)
}

// Inventory — состав железа.
type Inventory struct {
	Product  string `json:"product"`
	Serial   string `json:"serial"`
	Board    string `json:"board"`
	Firmware string `json:"firmware"`
	FWBuild  string `json:"fwBuild"`
	CPUs     []CPU  `json:"cpus"`
	DIMMs    []DIMM `json:"dimms"`
	Disks    []Disk `json:"disks"`
	PCIe     []PCIe `json:"pcie"`
}

type CPU struct {
	Socket  int    `json:"socket"`
	Present bool   `json:"present"`
	Model   string `json:"model"`
	MHz     int    `json:"mhz"`
}

type DIMM struct {
	Slot    string `json:"slot"` // CPU1 A0
	Present bool   `json:"present"`
	SizeGB  int    `json:"sizeGb"`
	Vendor  string `json:"vendor"`
	MHz     int    `json:"mhz"`
}

type Disk struct {
	Bay     int    `json:"bay"`
	Present bool   `json:"present"`
	Vendor  string `json:"vendor"`
	Model   string `json:"model"`
	Serial  string `json:"serial"`
}

type PCIe struct {
	Slot     int  `json:"slot"`
	Present  bool `json:"present"`
	VendorID int  `json:"vendorId"`
	DeviceID int  `json:"deviceId"`
}

// MediaShare — общая папка (NFS или Samba), с которой BMC сам подключает образы к серверу
// («Images Redirection» прошивки), без экрана KVM и без компьютера с клиентом.
type MediaShare struct {
	Enabled bool   `json:"enabled"`
	Type    string `json:"type"` // nfs | cifs
	Server  string `json:"server"`
	Path    string `json:"path"`
	User    string `json:"user"`
	// Password только на запись: BMC сохранённый пароль не отдаёт, для Samba он нужен при каждом сохранении.
	Password string `json:"password,omitempty"`
	Domain   string `json:"domain"`
}

// MediaImage — образ, который BMC видит в общей папке.
type MediaImage struct {
	Index int    `json:"index"`
	Name  string `json:"name"`
	Kind  string `json:"kind"` // cd | fd | hd
}

// MediaSlot — виртуальный привод BMC: CD/DVD, дискета или диск.
type MediaSlot struct {
	Kind  string `json:"kind"`
	Index int    `json:"index"`
	Image string `json:"image"`
	// State: idle — свободен, active — образ подключён к серверу, starting — подключается, error — не вышло.
	State string `json:"state"`
	Code  int    `json:"code"` // код состояния BMC, для error
}

// RemoteMedia — общая папка, образы в ней и приводы.
type RemoteMedia struct {
	Share  MediaShare   `json:"share"`
	Images []MediaImage `json:"images"`
	Slots  []MediaSlot  `json:"slots"`
	// MountError — BMC не смог открыть общую папку.
	MountError bool `json:"mountError"`
}
