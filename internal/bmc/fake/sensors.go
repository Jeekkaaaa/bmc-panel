package fake

import (
	"math"
	"time"

	"bmc-panel/internal/bmc"
)

type spec struct {
	name, unit string
	base, amp  float64
	th         bmc.Thresholds
	na         bool // нет показаний (датчика нет в корпусе)
	offValue   float64
}

var tempTh = bmc.Thresholds{UNC: f(103), UC: f(110), UNR: f(115)}
var dimmTh = bmc.Thresholds{UNC: f(100), UC: f(105), UNR: f(110)}
var fanTh = bmc.Thresholds{LNR: f(328), LC: f(492), LNC: f(820)}

// specs повторяют датчики настоящего RD450x (см. testdata ipmitool).
var specs = []spec{
	{name: "CPU1 Temp", unit: "degrees C", base: 43, amp: 3, th: tempTh, offValue: 24},
	{name: "CPU2 Temp", unit: "degrees C", base: 41, amp: 2.5, th: tempTh, offValue: 24},
	{name: "PCH Temp", unit: "degrees C", base: 46, amp: 1, th: bmc.Thresholds{UNC: f(100), UC: f(105), UNR: f(110)}, offValue: 26},
	{name: "System Temp", unit: "degrees C", base: 45, amp: 1, offValue: 25},
	{name: "Inlet Amb Temp", unit: "degrees C", na: true, th: bmc.Thresholds{LNC: f(7), UNC: f(40), UC: f(41), UNR: f(45)}},
	{name: "CPU1 VR Temp", unit: "degrees C", base: 48, amp: 2, th: bmc.Thresholds{UNC: f(113), UC: f(123), UNR: f(133)}, offValue: 25},
	{name: "CPU2 VR Temp", unit: "degrees C", base: 41, amp: 2, th: bmc.Thresholds{UNC: f(113), UC: f(123), UNR: f(133)}, offValue: 25},
	{name: "HDD Temp", unit: "degrees C", base: 50, amp: 0.5, th: bmc.Thresholds{UNC: f(60), UC: f(65), UNR: f(68)}, offValue: 27},
	{name: "Outlet Temp", unit: "degrees C", base: 46, amp: 1, offValue: 25},
	{name: "CPU1 DIMM A0", unit: "degrees C", base: 40, amp: 1, th: dimmTh, offValue: 24},
	{name: "CPU1 DIMM B1", unit: "degrees C", base: 38, amp: 1, th: dimmTh, offValue: 24},
	{name: "CPU2 DIMM A0", unit: "degrees C", base: 34, amp: 1, th: dimmTh, offValue: 24},
	{name: "System Fan1", unit: "RPM", base: 0, th: fanTh},
	{name: "System Fan2", unit: "RPM", base: 2050, amp: 30, th: fanTh},
	{name: "System Fan3", unit: "RPM", base: 2050, amp: 25, th: fanTh},
	{name: "Airflow rate", unit: "CFM", base: 7, amp: 0.2},
	{name: "SB3V", unit: "Volts", base: 3.2, amp: 0.01, th: bmc.Thresholds{LNR: f(2.6), LC: f(2.8), LNC: f(2.9), UNC: f(3.5), UC: f(3.6), UNR: f(3.9)}, offValue: 3.2},
	{name: "P3V3", unit: "Volts", base: 3.3, amp: 0.01, th: bmc.Thresholds{LNR: f(2.6), LC: f(2.8), LNC: f(2.9), UNC: f(3.5), UC: f(3.6), UNR: f(3.9)}},
	{name: "P5", unit: "Volts", base: 5.0, amp: 0.02, th: bmc.Thresholds{LNR: f(4), LC: f(4.4), LNC: f(4.6), UNC: f(5.4), UC: f(5.6), UNR: f(6)}},
	{name: "P12V5", unit: "Volts", base: 11.92, amp: 0.04, th: bmc.Thresholds{LNR: f(9.6), LC: f(10.6), LNC: f(11), UNC: f(13), UC: f(13.4), UNR: f(14.4)}},
	{name: "CPU1 Vcore", unit: "Volts", base: 1.76, amp: 0.01, th: bmc.Thresholds{LNR: f(0.905), LC: f(1.2), UC: f(2.0), UNR: f(2.2)}},
	{name: "CPU2 Vcore", unit: "Volts", base: 1.75, amp: 0.01, th: bmc.Thresholds{LNR: f(0.905), LC: f(1.2), UC: f(2.0), UNR: f(2.2)}},
	{name: "PSU1_VIN", unit: "Volts", na: true, th: bmc.Thresholds{LNR: f(81.74), LC: f(85.4)}},
	{name: "PSU2_VIN", unit: "Volts", base: 0, th: bmc.Thresholds{LNR: f(81.74), LC: f(85.4)}},
	{name: "PSU2_POUT", unit: "Watts", base: 0},
	{name: "CPU Power", unit: "Watts", base: 116, amp: 20},
	{name: "DIMM Power", unit: "Watts", base: 14, amp: 1.5},
	{name: "Fan Power", unit: "Watts", base: 2, amp: 0.1},
}

func status(v float64, t bmc.Thresholds) string {
	le := func(p *float64) bool { return p != nil && v <= *p }
	ge := func(p *float64) bool { return p != nil && v >= *p }
	switch {
	case le(t.LNR) || ge(t.UNR):
		return "nr"
	case le(t.LC) || ge(t.UC):
		return "cr"
	case le(t.LNC) || ge(t.UNC):
		return "nc"
	}
	return "ok"
}

func (c *Client) readings(now time.Time) []bmc.Sensor {
	ts := float64(now.Unix())
	out := make([]bmc.Sensor, 0, len(specs))
	for i, s := range specs {
		th := s.th
		if over, ok := c.thresh[s.name]; ok {
			th = over
		}
		sen := bmc.Sensor{Name: s.name, Unit: s.unit, Thresholds: th, Status: "na"}
		if !s.na {
			v := s.base + math.Sin(ts/97+float64(i))*s.amp + math.Sin(ts/23+float64(i)*2)*s.amp*0.3
			if !c.chassis.PowerOn {
				v = s.offValue
			}
			v = math.Round(v*1000) / 1000
			sen.Value, sen.Status = &v, status(v, th)
		}
		out = append(out, sen)
	}
	return out
}
