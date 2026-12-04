package fake

import (
	"context"
	"fmt"

	"bmc-panel/internal/bmc"
)

// Заглушка общей папки: при включённой папке «видит» три образа и держит три привода, как RD450x.
var fakeImages = []bmc.MediaImage{
	{Index: 0, Name: "debian-13.2.0-amd64-netinst.iso", Kind: "cd"},
	{Index: 1, Name: "proxmox-ve_9.1-1.iso", Kind: "cd"},
	{Index: 0, Name: "freedos.img", Kind: "fd"},
}

func (c *Client) RemoteMedia(ctx context.Context) (bmc.RemoteMedia, error) {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	m := bmc.RemoteMedia{Share: c.share, Images: []bmc.MediaImage{}, Slots: []bmc.MediaSlot{}}
	m.Share.Password = ""
	if !c.share.Enabled {
		return m, nil
	}
	if c.slots == nil {
		c.slots = []bmc.MediaSlot{{Kind: "cd", State: "idle"}, {Kind: "fd", State: "idle"}, {Kind: "hd", State: "idle"}}
	}
	m.Slots = append(m.Slots, c.slots...)
	if c.share.Server == "" {
		m.MountError = true
		return m, nil
	}
	m.Images = append(m.Images, fakeImages...)
	return m, nil
}

func (c *Client) SetMediaShare(ctx context.Context, s bmc.MediaShare) error {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	if s.Enabled && s.Type == "cifs" && s.Password == "" {
		return fmt.Errorf("BMC вернул HAPI_STATUS 410") // как настоящий: 0x9A — нет пароля
	}
	c.share = s
	return nil
}

func (c *Client) Redirect(ctx context.Context, slot bmc.MediaSlot, image int, start bool) error {
	c.wait()
	c.mu.Lock()
	defer c.mu.Unlock()
	for i, s := range c.slots {
		if s.Kind != slot.Kind || s.Index != slot.Index {
			continue
		}
		if !start {
			c.slots[i].State, c.slots[i].Image = "idle", ""
			return nil
		}
		for _, img := range fakeImages {
			if img.Kind == slot.Kind && img.Index == image {
				c.slots[i].State, c.slots[i].Image = "active", img.Name
				return nil
			}
		}
		return fmt.Errorf("BMC вернул HAPI_STATUS 1")
	}
	return fmt.Errorf("нет привода %s %d", slot.Kind, slot.Index)
}
