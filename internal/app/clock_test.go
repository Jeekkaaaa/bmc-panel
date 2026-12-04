package app

import (
	"testing"
	"time"

	"bmc-panel/internal/bmc"
)

func TestClockView(t *testing.T) {
	now := time.Date(2026, 12, 4, 12, 27, 0, 0, time.UTC)
	v := clockView(bmc.Clock{Time: now.Add(4*time.Hour + 3*time.Second)}, now)
	if v.OffsetMin != 240 || v.DriftSec != 3 || v.Timezone != "UTC+4" || !v.Time.Equal(now.Add(3*time.Second)) {
		t.Fatalf("%+v", v)
	}
	ev := shiftEvents([]bmc.Event{{ID: 1, Time: now.Add(4 * time.Hour)}, {ID: 2}}, 4*time.Hour)
	if !ev[0].Time.Equal(now) || !ev[1].Time.IsZero() {
		t.Fatalf("%+v", ev)
	}
}
