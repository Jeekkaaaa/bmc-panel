package ipmitool

import (
	"context"
	"strconv"
	"strings"
	"time"

	"bmc-panel/internal/bmc"
)

// parseSEL разбирает `ipmitool sel elist`: id(hex) | дата | время | датчик | событие | направление [| показание].
// Записи до синхронизации часов идут как «Pre-Init | счётчик» — у них нет времени.
func parseSEL(out string) []bmc.Event {
	var list []bmc.Event
	for _, line := range strings.Split(out, "\n") {
		c := columns(line)
		if len(c) < 5 {
			continue
		}
		id, err := strconv.ParseInt(c[0], 16, 64)
		if err != nil {
			continue
		}
		var ts time.Time
		rest := c[2:]
		if c[1] == "Pre-Init" {
			rest = c[3:]
		} else {
			ts, _ = time.Parse("01/02/06 15:04:05", c[1]+" "+strings.TrimSuffix(c[2], " UTC"))
			rest = c[3:]
		}
		if len(rest) < 3 {
			continue
		}
		msg := rest[1]
		if len(rest) > 3 && rest[3] != "" {
			msg += " (" + rest[3] + ")"
		}
		list = append(list, bmc.Event{
			ID: int(id), Time: ts, Sensor: rest[0], Message: msg,
			Asserted: rest[2] == "Asserted", Raw: strings.TrimSpace(line),
		})
	}
	return list
}

func parseSELInfo(out string) bmc.SELInfo {
	kv := keyValues(out)
	n, _ := strconv.Atoi(kv["Entries"])
	capacity, _ := strconv.Atoi(kv["# of Alloc Units"])
	return bmc.SELInfo{Entries: n, Capacity: capacity}
}

func (c *Client) Events(ctx context.Context) ([]bmc.Event, bmc.SELInfo, error) {
	info, err := c.r.Run(ctx, "sel", "info")
	if err != nil {
		return nil, bmc.SELInfo{}, err
	}
	out, err := c.r.Run(ctx, "sel", "elist")
	if err != nil {
		return nil, bmc.SELInfo{}, err
	}
	return parseSEL(out), parseSELInfo(info), nil
}

func (c *Client) ClearEvents(ctx context.Context) error {
	_, err := c.r.Run(ctx, "sel", "clear")
	return err
}
