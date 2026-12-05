package web

import (
	"context"
	"testing"
	"time"
)

// Close не ждёт дольше ctx, даже если блокировку держит долгий запрос к вебу BMC.
func TestCloseRespectsContext(t *testing.T) {
	c := New(func() Target { return Target{} })
	c.mu.Lock() // идёт «долгий запрос»
	defer c.mu.Unlock()
	ctx, cancel := context.WithTimeout(context.Background(), 100*time.Millisecond)
	defer cancel()
	start := time.Now()
	c.Close(ctx)
	if d := time.Since(start); d > time.Second {
		t.Fatalf("Close ждал %v, хотя ctx истёк через 100 мс", d)
	}
}
