package ipmitool

import (
	"context"
	"fmt"
	"net"
	"strconv"
	"strings"

	"bmc-panel/internal/bmc"
)

func parseLan(out string, channel int) bmc.LanConfig {
	kv := keyValues(out)
	l := bmc.LanConfig{
		Channel: channel,
		Source:  "static",
		IP:      kv["IP Address"],
		Mask:    kv["Subnet Mask"],
		Gateway: kv["Default Gateway IP"],
		MAC:     strings.ToUpper(kv["MAC Address"]),
	}
	if strings.HasPrefix(kv["IP Address Source"], "DHCP") {
		l.Source = "dhcp"
	}
	if v, err := strconv.Atoi(kv["802.1q VLAN ID"]); err == nil {
		l.VLAN = v
	}
	return l
}

func (c *Client) Lan(ctx context.Context) (bmc.LanConfig, error) {
	out, err := c.r.Run(ctx, "lan", "print", strconv.Itoa(c.LanChannel))
	if err != nil {
		return bmc.LanConfig{}, err
	}
	return parseLan(out, c.LanChannel), nil
}

func validIPv4(s string) bool {
	ip := net.ParseIP(s)
	return ip != nil && ip.To4() != nil
}

// lanCommands — набор команд `lan set` для новых настроек. Команды, после которых BMC может
// пропасть со старого адреса (VLAN, сам адрес, переход на DHCP), идут в конце: иначе следующие
// уйдут на адрес, где BMC уже нет. breaks — с какого номера начинаются такие команды.
func lanCommands(ch int, l bmc.LanConfig) (cmds [][]string, breaks int, err error) {
	chs := strconv.Itoa(ch)
	set := func(args ...string) { cmds = append(cmds, append([]string{"lan", "set", chs}, args...)) }
	var vlan []string
	switch {
	case l.VLAN == 0:
		vlan = []string{"vlan", "id", "off"}
	case l.VLAN > 0 && l.VLAN < 4095:
		vlan = []string{"vlan", "id", strconv.Itoa(l.VLAN)}
	default:
		return nil, 0, fmt.Errorf("VLAN: от 1 до 4094 или 0, чтобы выключить")
	}
	switch l.Source {
	case "dhcp":
		breaks = 0
		set(vlan...)
		set("ipsrc", "dhcp")
	case "static":
		if !validIPv4(l.IP) || !validIPv4(l.Mask) || (l.Gateway != "" && !validIPv4(l.Gateway)) {
			return nil, 0, fmt.Errorf("адрес, маска или шлюз записаны неверно")
		}
		set("ipsrc", "static")
		set("netmask", l.Mask)
		if l.Gateway != "" {
			set("defgw", "ipaddr", l.Gateway)
		}
		breaks = len(cmds)
		set(vlan...)
		set("ipaddr", l.IP)
	default:
		return nil, 0, fmt.Errorf("источник адреса: dhcp или static")
	}
	return cmds, breaks, nil
}

// SetLan применяет настройки. Если оборвалась команда, после которой BMC мог уйти на новый
// адрес, возвращает bmc.ErrLanMaybeApplied: применилось ли, покажет поиск BMC.
func (c *Client) SetLan(ctx context.Context, l bmc.LanConfig) error {
	cmds, breaks, err := lanCommands(c.LanChannel, l)
	if err != nil {
		return err
	}
	for i, args := range cmds {
		if _, err := c.r.Run(ctx, args...); err != nil {
			if i >= breaks {
				return fmt.Errorf("%w: %v", bmc.ErrLanMaybeApplied, err)
			}
			return err
		}
	}
	return nil
}
