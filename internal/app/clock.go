package app

import (
	"context"
	"fmt"
	"time"

	"bmc-panel/internal/bmc"
)

// ClockView — часы BMC. BMC держит время своего пояса и подписывает его как UTC,
// поэтому панель считает сдвиг (с точностью до 15 минут) и поправляет время журнала.
type ClockView struct {
	Time      time.Time `json:"time"`      // настоящее время по часам BMC (UTC)
	Timezone  string    `json:"timezone"`  // пояс, в котором BMC держит часы
	OffsetMin int       `json:"offsetMin"` // сдвиг пояса, минут
	DriftSec  int       `json:"driftSec"`  // насколько часы BMC спешат (+) или отстают (−) сверх пояса
}

func clockView(c bmc.Clock, now time.Time) ClockView {
	diff := c.Time.Sub(now)
	off := diff.Round(15 * time.Minute)
	v := ClockView{Time: c.Time.Add(-off).UTC(), OffsetMin: int(off.Minutes()), DriftSec: int((diff - off).Seconds())}
	v.Timezone = fmt.Sprintf("UTC%+d", v.OffsetMin/60)
	if m := v.OffsetMin % 60; m != 0 {
		v.Timezone += fmt.Sprintf(":%02d", abs(m))
	}
	return v
}

func abs(x int) int {
	if x < 0 {
		return -x
	}
	return x
}

func (p *Panel) clock(ctx context.Context) (ClockView, error) {
	c, err := p.bmc.Clock(ctx)
	if err != nil {
		return ClockView{}, err
	}
	v := clockView(c, time.Now())
	p.mu.Lock()
	p.offset = time.Duration(v.OffsetMin) * time.Minute
	p.mu.Unlock()
	return v, nil
}
