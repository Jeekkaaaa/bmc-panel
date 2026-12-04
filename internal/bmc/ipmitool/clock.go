package ipmitool

import (
	"context"
	"strings"
	"time"

	"bmc-panel/internal/bmc"
)

// parseClock разбирает `sel time get`. ipmitool пишет «UTC», но BMC держит местное время
// своего пояса, поэтому время отдаётся как есть, а сдвиг считает app.
func parseClock(out string) (time.Time, error) {
	return time.Parse("01/02/06 15:04:05", strings.TrimSuffix(strings.TrimSpace(out), " UTC"))
}

func (c *Client) Clock(ctx context.Context) (bmc.Clock, error) {
	out, err := c.r.Run(ctx, "sel", "time", "get")
	if err != nil {
		return bmc.Clock{}, err
	}
	t, err := parseClock(out)
	return bmc.Clock{Time: t}, err
}
