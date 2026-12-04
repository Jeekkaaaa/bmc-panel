package discovery

import (
	"context"
	"fmt"
	"time"
)

// Finder ищет «наш» BMC: сначала пробует известный адрес, потом сканирует подсети,
// каждого ответившего проверяет через Verify (MAC и серийный номер).
type Finder struct {
	Subnets []string
	Timeout time.Duration
	Verify  func(ctx context.Context, host string) error
}

// Find возвращает адрес BMC. known — последний известный адрес, проверяется первым.
func (f Finder) Find(ctx context.Context, known string) (string, error) {
	if known != "" && f.Verify(ctx, known) == nil {
		return known, nil
	}
	timeout := f.Timeout
	if timeout == 0 {
		timeout = 800 * time.Millisecond
	}
	cands, err := Scan(ctx, f.Subnets, timeout)
	if err != nil {
		return "", err
	}
	var lastErr error
	for _, h := range cands {
		if h == known {
			continue
		}
		if err := f.Verify(ctx, h); err != nil {
			lastErr = err
			continue
		}
		return h, nil
	}
	if lastErr != nil {
		return "", fmt.Errorf("BMC отвечают (%d), но ни один не наш: %w", len(cands), lastErr)
	}
	return "", fmt.Errorf("в подсетях %v нет ответивших BMC", f.Subnets)
}
