package ipmitool

import (
	"context"
	"strings"
)

// FRU — паспорт платы из FRU ID 0.
type FRU struct {
	Product string
	Version string
	Serial  string
	Board   string
}

func parseFRU(out string) FRU {
	first, _, _ := strings.Cut(out, "\n\n")
	kv := keyValues(first)
	return FRU{
		Product: kv["Product Name"],
		Version: kv["Product Version"],
		Serial:  kv["Product Serial"],
		Board:   strings.TrimSpace(kv["Board Mfg"] + " " + kv["Board Product"]),
	}
}

func (c *Client) FRU(ctx context.Context) (FRU, error) {
	out, err := c.r.Run(ctx, "fru", "print", "0")
	if err != nil {
		return FRU{}, err
	}
	return parseFRU(out), nil
}
