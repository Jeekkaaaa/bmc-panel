package ipmitool

import (
	"context"
	"strconv"
	"strings"

	"bmc-panel/internal/bmc"
)

// parseSensors разбирает `ipmitool sensor`: имя | значение | единица | статус | lnr | lc | lnc | unc | uc | unr.
// Дискретные датчики (единица «discrete») пропускаются: для панели это не показания.
func parseSensors(out string) []bmc.Sensor {
	var list []bmc.Sensor
	for _, line := range strings.Split(out, "\n") {
		c := columns(line)
		if len(c) < 10 || c[0] == "" || c[2] == "discrete" {
			continue
		}
		list = append(list, bmc.Sensor{
			Name:   c[0],
			Value:  number(c[1]),
			Unit:   c[2],
			Status: c[3],
			Thresholds: bmc.Thresholds{
				LNR: number(c[4]), LC: number(c[5]), LNC: number(c[6]),
				UNC: number(c[7]), UC: number(c[8]), UNR: number(c[9]),
			},
		})
	}
	return list
}

func (c *Client) Sensors(ctx context.Context) ([]bmc.Sensor, error) {
	out, err := c.r.Run(ctx, "sensor")
	if err != nil {
		return nil, err
	}
	return parseSensors(out), nil
}

// SetThresholds задаёт каждый указанный порог отдельно. Снять порог через IPMI нельзя, nil пропускается.
func (c *Client) SetThresholds(ctx context.Context, name string, t bmc.Thresholds) error {
	set := []struct {
		key string
		v   *float64
	}{{"lnr", t.LNR}, {"lcr", t.LC}, {"lnc", t.LNC}, {"unc", t.UNC}, {"ucr", t.UC}, {"unr", t.UNR}}
	for _, s := range set {
		if s.v == nil {
			continue
		}
		val := strconv.FormatFloat(*s.v, 'f', -1, 64)
		if _, err := c.r.Run(ctx, "sensor", "thresh", name, s.key, val); err != nil {
			return err
		}
	}
	return nil
}
