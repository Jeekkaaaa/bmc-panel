package domain

import (
	"fmt"
	"strings"

	"bmc-panel/internal/bmc"
)

// CheckPowerConfirm — защита от случайного нажатия: для снятия питания нужно имя сервера,
// для остальных действий — "yes".
func CheckPowerConfirm(a bmc.PowerAction, confirm, serverName string) error {
	if a == bmc.PowerOff {
		if !strings.EqualFold(strings.TrimSpace(confirm), serverName) {
			return fmt.Errorf("для снятия питания введите имя сервера %s", serverName)
		}
		return nil
	}
	if confirm != "yes" {
		return fmt.Errorf("действие нужно подтвердить")
	}
	return nil
}

// ServiceTitle — человеческое имя службы BMC.
func ServiceTitle(name string) string {
	switch name {
	case "web":
		return "Веб-интерфейс"
	case "kvm":
		return "Удалённый экран (KVM)"
	case "cd-media":
		return "Виртуальный CD/DVD"
	case "fd-media":
		return "Виртуальная дискета"
	case "hd-media":
		return "Виртуальный диск"
	case "ssh":
		return "SSH"
	case "telnet":
		return "Telnet"
	}
	return name
}

// ServiceUsedByPanel — нужна ли служба самой панели. Веб нужен для состава, служб и времени,
// KVM — для экрана сервера.
func ServiceUsedByPanel(name string) bool { return name == "web" || name == "kvm" }

// PCIeName — известные устройства этой сборки.
func PCIeName(vendor, device int) string {
	switch {
	case vendor == 0x2646:
		return "Kingston NVMe"
	case vendor == 0x10de && device == 0x1c03:
		return "NVIDIA GeForce GTX 1060"
	case vendor == 0x10de:
		return "NVIDIA"
	case vendor == 0x8086:
		return "Intel"
	case vendor == 0x1000:
		return "LSI / Broadcom"
	case vendor == 0x15b3:
		return "Mellanox"
	}
	return ""
}
