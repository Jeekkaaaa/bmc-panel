// Package megarac собирает IPMI (ipmitool) и веб-API MegaRAC в один bmc.Client.
// IPMI — питание, датчики, журнал, загрузка, сеть, учётки, часы, SOL. Веб — только состав железа, службы, NTP,
// журнал входов, копии настроек и образы с общей папки:
// веб-сервер этой прошивки хрупкий, к нему обращаемся как можно реже.
package megarac

import (
	"context"

	"bmc-panel/internal/bmc"
	"bmc-panel/internal/bmc/ipmitool"
	"bmc-panel/internal/bmc/web"
)

type Client struct {
	*ipmitool.Client
	web *web.Client
}

var _ bmc.Client = (*Client)(nil)

func New(ipmi *ipmitool.Client, w *web.Client) *Client {
	return &Client{Client: ipmi, web: w}
}

func (c *Client) Inventory(ctx context.Context) (bmc.Inventory, error) {
	inv, err := c.web.Inventory(ctx)
	if err != nil {
		return inv, err
	}
	if f, err := c.Client.FRU(ctx); err == nil {
		inv.Product, inv.Serial, inv.Board = f.Product, f.Serial, f.Board
	}
	return inv, nil
}

func (c *Client) Services(ctx context.Context) ([]bmc.Service, error) { return c.web.Services(ctx) }
func (c *Client) SetService(ctx context.Context, s bmc.Service) error {
	return c.web.SetService(ctx, s)
}
func (c *Client) NTP(ctx context.Context) (bmc.NTP, error)       { return c.web.NTP(ctx) }
func (c *Client) SetNTP(ctx context.Context, n bmc.NTP) error    { return c.web.SetNTP(ctx, n) }
func (c *Client) AuditLog(ctx context.Context) ([]string, error) { return c.web.AuditLog(ctx) }

func (c *Client) ConfigBackup(ctx context.Context) ([]byte, error) { return c.web.ConfigBackup(ctx) }
func (c *Client) ConfigRestore(ctx context.Context, data []byte) error {
	return c.web.ConfigRestore(ctx, data)
}

func (c *Client) RemoteMedia(ctx context.Context) (bmc.RemoteMedia, error) {
	return c.web.RemoteMedia(ctx)
}
func (c *Client) SetMediaShare(ctx context.Context, s bmc.MediaShare) error {
	return c.web.SetMediaShare(ctx, s)
}
func (c *Client) Redirect(ctx context.Context, slot bmc.MediaSlot, image int, start bool) error {
	return c.web.Redirect(ctx, slot, image, start)
}

func (c *Client) KVM(ctx context.Context) (bmc.KVMLaunch, error) { return c.web.KVM(ctx) }

// Close закрывает веб-сессию BMC.
func (c *Client) Close(ctx context.Context) { c.web.Close(ctx) }
