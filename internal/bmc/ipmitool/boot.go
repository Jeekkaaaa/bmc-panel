package ipmitool

import (
	"context"
	"fmt"
	"strings"

	"bmc-panel/internal/bmc"
)

var bootSelectors = map[string]bmc.BootDevice{
	"No override":                        bmc.BootNone,
	"Force PXE":                          bmc.BootPXE,
	"Force Boot from default Hard-Drive": bmc.BootDisk,
	"Force Boot from CD/DVD":             bmc.BootCDROM,
	"Force Boot into BIOS Setup":         bmc.BootBIOS,
}

// parseBoot разбирает `chassis bootparam get 5`.
func parseBoot(out string) bmc.BootConfig {
	b := bmc.BootConfig{Device: bmc.BootNone}
	for _, line := range strings.Split(out, "\n") {
		l := strings.TrimSpace(strings.TrimPrefix(strings.TrimSpace(line), "- "))
		switch {
		case strings.HasPrefix(l, "Boot Device Selector"):
			_, v, _ := strings.Cut(l, ":")
			if d, ok := bootSelectors[strings.TrimSpace(v)]; ok {
				b.Device = d
			}
		case strings.HasPrefix(l, "Options apply to all future boots"):
			b.Persistent = true
		case strings.HasPrefix(l, "BIOS EFI boot"):
			b.UEFI = true
		}
	}
	if strings.Contains(out, "Boot Flag Invalid") {
		b.Device = bmc.BootNone
	}
	return b
}

func (c *Client) Boot(ctx context.Context) (bmc.BootConfig, error) {
	out, err := c.r.Run(ctx, "chassis", "bootparam", "get", "5")
	if err != nil {
		return bmc.BootConfig{}, err
	}
	return parseBoot(out), nil
}

func bootArgs(b bmc.BootConfig) ([]string, error) {
	switch b.Device {
	case bmc.BootNone, bmc.BootDisk, bmc.BootPXE, bmc.BootCDROM, bmc.BootBIOS:
	default:
		return nil, fmt.Errorf("неизвестное устройство загрузки %q", b.Device)
	}
	args := []string{"chassis", "bootdev", string(b.Device)}
	var opts []string
	if b.Persistent {
		opts = append(opts, "persistent")
	}
	if b.UEFI {
		opts = append(opts, "efiboot")
	}
	if len(opts) > 0 {
		args = append(args, "options="+strings.Join(opts, ","))
	}
	return args, nil
}

func (c *Client) SetBoot(ctx context.Context, b bmc.BootConfig) error {
	args, err := bootArgs(b)
	if err != nil {
		return err
	}
	_, err = c.r.Run(ctx, args...)
	return err
}
