package app

import (
	"context"
	"errors"
	"testing"

	"bmc-panel/internal/bmc"
)

func TestRemoteMediaFlow(t *testing.T) {
	p, _ := backupPanel(t)
	p.opt.PanelShare = bmc.MediaShare{Enabled: true, Type: "cifs", Server: "198.51.100.10", Path: "/media", User: "bmcmedia", Password: "p"}
	ctx := context.Background()
	v, err := p.RemoteMedia(ctx)
	if err != nil || v.Share.Enabled || v.PanelShare == nil || v.PanelShare.Password != "" {
		t.Fatalf("до настройки: %+v %v", v, err)
	}
	var cf ErrConflict
	if err := p.Redirect(ctx, "admin", bmc.MediaSlot{Kind: "cd"}, 0, true); !errors.As(err, &cf) {
		t.Fatalf("без папки подключать нельзя: %v", err)
	}
	if err := p.UsePanelShare(ctx, "admin"); err != nil {
		t.Fatal(err)
	}
	v, _ = p.RemoteMedia(ctx)
	if !v.UsingPanel || len(v.Images) == 0 || len(v.Slots) != 3 {
		t.Fatalf("папка панели: %+v", v)
	}
	if err := p.Redirect(ctx, "admin", bmc.MediaSlot{Kind: "cd"}, 1, true); err != nil {
		t.Fatal(err)
	}
	if err := p.Redirect(ctx, "admin", bmc.MediaSlot{Kind: "cd"}, 0, true); !errors.As(err, &cf) {
		t.Fatalf("занятый привод: %v", err)
	}
	v, _ = p.RemoteMedia(ctx)
	if v.Slots[0].State != "active" || v.Slots[0].Image != "proxmox-ve_9.1-1.iso" {
		t.Fatalf("привод CD: %+v", v.Slots[0])
	}
	if err := p.Redirect(ctx, "admin", bmc.MediaSlot{Kind: "cd"}, 0, false); err != nil {
		t.Fatal(err)
	}
	// папку панели можно пересохранить без пароля
	if err := p.SetMediaShare(ctx, "admin", bmc.MediaShare{Enabled: true, Type: "cifs", Server: "198.51.100.10", Path: "/media", User: "bmcmedia"}); err != nil {
		t.Fatal(err)
	}
	var in ErrInput
	for _, s := range []bmc.MediaShare{
		{Enabled: true, Type: "smb", Server: "1.2.3.4", Path: "/x"},
		{Enabled: true, Type: "nfs", Server: "nas.local", Path: "/x"},
		{Enabled: true, Type: "cifs", Server: "1.2.3.4", Path: "/x"},
		{Enabled: true, Type: "nfs", Server: "1.2.3.4", Path: " "},
		{Enabled: true, Type: "cifs", Server: "1.2.3.4", Path: "/x", User: "u"}, // без пароля
	} {
		if err := p.SetMediaShare(ctx, "admin", s); !errors.As(err, &in) {
			t.Errorf("%+v: ждали ошибку ввода, %v", s, err)
		}
	}
}
