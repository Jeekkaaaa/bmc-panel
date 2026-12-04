package ipmitool

import (
	"context"
	"fmt"
	"regexp"
	"strconv"

	"bmc-panel/internal/bmc"
)

func parseChassis(out string) bmc.Chassis {
	kv := keyValues(out)
	return bmc.Chassis{
		PowerOn:    kv["System Power"] == "on",
		Policy:     kv["Power Restore Policy"],
		LastEvent:  kv["Last Power Event"],
		Intrusion:  boolWord(kv["Chassis Intrusion"]),
		DriveFault: boolWord(kv["Drive Fault"]),
		FanFault:   boolWord(kv["Cooling/Fan Fault"]),
		PowerFault: boolWord(kv["Main Power Fault"]) || boolWord(kv["Power Control Fault"]),
	}
}

var pohRe = regexp.MustCompile(`(\d+) days?, (\d+) hours?`)

func parsePOH(out string) int {
	m := pohRe.FindStringSubmatch(out)
	if m == nil {
		return 0
	}
	d, _ := strconv.Atoi(m[1])
	h, _ := strconv.Atoi(m[2])
	return d*24 + h
}

func (c *Client) Chassis(ctx context.Context) (bmc.Chassis, error) {
	out, err := c.r.Run(ctx, "chassis", "status")
	if err != nil {
		return bmc.Chassis{}, err
	}
	ch := parseChassis(out)
	if poh, err := c.r.Run(ctx, "chassis", "poh"); err == nil {
		ch.PowerOnHours = parsePOH(poh)
	}
	return ch, nil
}

func (c *Client) Power(ctx context.Context, a bmc.PowerAction) error {
	switch a {
	case bmc.PowerOn, bmc.PowerSoft, bmc.PowerReset, bmc.PowerCycle, bmc.PowerOff:
	default:
		return fmt.Errorf("неизвестное действие %q", a)
	}
	_, err := c.r.Run(ctx, "chassis", "power", string(a))
	return err
}

func (c *Client) Identify(ctx context.Context, seconds int) error {
	if seconds < 0 || seconds > 255 {
		return fmt.Errorf("маяк: от 0 до 255 секунд")
	}
	_, err := c.r.Run(ctx, "chassis", "identify", strconv.Itoa(seconds))
	return err
}

func (c *Client) SetPolicy(ctx context.Context, policy string) error {
	switch policy {
	case "always-on", "previous", "always-off":
	default:
		return fmt.Errorf("неизвестная политика %q", policy)
	}
	_, err := c.r.Run(ctx, "chassis", "policy", policy)
	return err
}

func (c *Client) ResetBMC(ctx context.Context) error {
	_, err := c.r.Run(ctx, "mc", "reset", "cold")
	return err
}
