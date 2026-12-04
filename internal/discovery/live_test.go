package discovery

import (
	"context"
	"os"
	"testing"
	"time"
)

// Живой скан по сети: BMC_SCAN_LIVE=10.0.0.0/24 go test -run Live ./internal/discovery
func TestLiveScan(t *testing.T) {
	cidr := os.Getenv("BMC_SCAN_LIVE")
	if cidr == "" {
		t.Skip("нужен BMC_SCAN_LIVE")
	}
	start := time.Now()
	found, err := Scan(context.Background(), []string{cidr}, 800*time.Millisecond)
	t.Logf("за %s: %v %v", time.Since(start).Round(time.Millisecond), found, err)
}
