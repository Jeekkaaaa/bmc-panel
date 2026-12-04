package bmc

import (
	"context"
	"io"
)

// PowerAction — действие с питанием сервера.
type PowerAction string

const (
	PowerOn    PowerAction = "on"
	PowerSoft  PowerAction = "soft"  // кнопка питания, ОС выключается сама
	PowerReset PowerAction = "reset" // перезагрузка без остановки ОС
	PowerCycle PowerAction = "cycle" // снять и вернуть питание
	PowerOff   PowerAction = "off"   // снять питание сразу
)

// Client — всё, что панель делает с BMC. Прошивки и заводского сброса здесь нет намеренно.
type Client interface {
	Chassis(ctx context.Context) (Chassis, error)
	Power(ctx context.Context, a PowerAction) error
	Identify(ctx context.Context, seconds int) error
	SetPolicy(ctx context.Context, policy string) error

	Sensors(ctx context.Context) ([]Sensor, error)
	SetThresholds(ctx context.Context, name string, t Thresholds) error

	Events(ctx context.Context) ([]Event, SELInfo, error)
	ClearEvents(ctx context.Context) error

	Boot(ctx context.Context) (BootConfig, error)
	SetBoot(ctx context.Context, b BootConfig) error

	Lan(ctx context.Context) (LanConfig, error)
	SetLan(ctx context.Context, l LanConfig) error

	Users(ctx context.Context) ([]User, error)
	SetUser(ctx context.Context, id int, c UserChange) error

	Services(ctx context.Context) ([]Service, error)
	SetService(ctx context.Context, s Service) error

	NTP(ctx context.Context) (NTP, error)
	// AuditLog — журнал входов BMC строками syslog, время в поясе BMC. BMC держит его в памяти:
	// после перезапуска BMC он пустой.
	AuditLog(ctx context.Context) ([]string, error)
	SetNTP(ctx context.Context, n NTP) error
	Clock(ctx context.Context) (Clock, error)

	Inventory(ctx context.Context) (Inventory, error)

	ResetBMC(ctx context.Context) error

	// RemoteMedia — общая папка с образами, образы в ней и состояние приводов BMC.
	RemoteMedia(ctx context.Context) (RemoteMedia, error)
	SetMediaShare(ctx context.Context, s MediaShare) error
	// Redirect подключает образ image (номер из RemoteMedia.Images) к приводу slot или отключает привод.
	Redirect(ctx context.Context, slot MediaSlot, image int, start bool) error

	// ConfigBackup делает на BMC копию всех разделов настроек и отдаёт файл.
	ConfigBackup(ctx context.Context) ([]byte, error)
	// ConfigRestore загружает копию в BMC и запускает восстановление. После него BMC перезапускается сам.
	ConfigRestore(ctx context.Context, data []byte) error

	// KVM отдаёт файл запуска родного Java-клиента KVM и способ скачать его файлы.
	KVM(ctx context.Context) (KVMLaunch, error)

	// SOL открывает текстовую консоль сервера. Закрытие потока завершает сеанс.
	SOL(ctx context.Context) (io.ReadWriteCloser, error)
}
