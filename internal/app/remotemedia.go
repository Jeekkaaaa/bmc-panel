package app

import (
	"context"
	"fmt"
	"net"
	"strings"

	"bmc-panel/internal/bmc"
)

// RemoteMediaView — образы с общей папки, которые BMC подключает к серверу сам.
type RemoteMediaView struct {
	bmc.RemoteMedia
	// PanelShare — панель раздаёт свою папку образов по Samba; можно подключить её одной кнопкой.
	PanelShare *bmc.MediaShare `json:"panelShare"`
	// UsingPanel — в BMC сейчас настроена папка панели.
	UsingPanel bool `json:"usingPanel"`
}

func (p *Panel) RemoteMedia(ctx context.Context) (RemoteMediaView, error) {
	ctx, cancel := ctxShort(ctx)
	defer cancel()
	m, err := p.bmc.RemoteMedia(ctx)
	if err != nil {
		return RemoteMediaView{}, err
	}
	v := RemoteMediaView{RemoteMedia: m}
	if ps := p.opt.PanelShare; ps.Server != "" {
		ps.Password = ""
		v.PanelShare = &ps
		v.UsingPanel = m.Share.Enabled && m.Share.Type == "cifs" && m.Share.Server == ps.Server &&
			strings.EqualFold(strings.Trim(m.Share.Path, "/"), strings.Trim(ps.Path, "/"))
	}
	return v, nil
}

func checkShare(s bmc.MediaShare) error {
	if !s.Enabled {
		return nil
	}
	if s.Type != "nfs" && s.Type != "cifs" {
		return ErrInput{Msg: "тип папки: nfs или cifs"}
	}
	if net.ParseIP(strings.TrimSpace(s.Server)) == nil {
		return ErrInput{Msg: "адрес сервера с папкой — IP-адрес: BMC не всегда умеет DNS"}
	}
	if strings.TrimSpace(s.Path) == "" {
		return ErrInput{Msg: "укажите путь к папке"}
	}
	if s.Type == "cifs" && strings.TrimSpace(s.User) == "" {
		return ErrInput{Msg: "для Samba нужна учётка"}
	}
	if len(s.Password) > 32 {
		return ErrInput{Msg: "BMC принимает пароль папки не длиннее 32 символов"}
	}
	return nil
}

// SetMediaShare сохраняет в BMC общую папку с образами (или выключает удалённые носители).
func (p *Panel) SetMediaShare(ctx context.Context, user string, s bmc.MediaShare) error {
	if err := checkShare(s); err != nil {
		return err
	}
	s.Server, s.Path = strings.TrimSpace(s.Server), strings.TrimSpace(s.Path)
	if ps := p.opt.PanelShare; s.Enabled && s.Type == "cifs" && s.Password == "" {
		// папку панели можно пересохранить без пароля: он есть у панели
		if ps.Server != "" && s.Server == ps.Server && s.User == ps.User {
			s.Password = ps.Password
		} else {
			return ErrInput{Msg: "введите пароль папки: BMC не отдаёт сохранённый, а без него Samba не пустит"}
		}
	}
	params := map[string]any{"enabled": s.Enabled, "type": s.Type, "server": s.Server, "path": s.Path}
	return p.audit(user, "media.share", params, func() error {
		ctx, cancel := ctxShort(ctx)
		defer cancel()
		return p.bmc.SetMediaShare(ctx, s)
	})
}

// UsePanelShare настраивает в BMC папку образов самой панели.
func (p *Panel) UsePanelShare(ctx context.Context, user string) error {
	if p.opt.PanelShare.Server == "" {
		return ErrConflict{Msg: "панель не раздаёт папку образов: не задан MEDIA_SHARE_HOST"}
	}
	return p.SetMediaShare(ctx, user, p.opt.PanelShare)
}

// Redirect подключает образ к приводу BMC или отключает привод.
func (p *Panel) Redirect(ctx context.Context, user string, slot bmc.MediaSlot, image int, start bool) error {
	params := map[string]any{"kind": slot.Kind, "slot": slot.Index, "start": start}
	return p.audit(user, "media.redirect", params, func() error {
		ctx, cancel := ctxShort(ctx)
		defer cancel()
		m, err := p.bmc.RemoteMedia(ctx)
		if err != nil {
			return err
		}
		if !m.Share.Enabled {
			return ErrConflict{Msg: "сначала настройте общую папку с образами"}
		}
		var found *bmc.MediaSlot
		for i := range m.Slots {
			if m.Slots[i].Kind == slot.Kind && m.Slots[i].Index == slot.Index {
				found = &m.Slots[i]
			}
		}
		if found == nil {
			return ErrInput{Msg: "у BMC нет такого привода"}
		}
		if start {
			if found.State == "active" || found.State == "starting" {
				return ErrConflict{Msg: fmt.Sprintf("к приводу уже подключён образ %s, сначала отключите его", found.Image)}
			}
			ok := false
			for _, img := range m.Images {
				if img.Kind == slot.Kind && img.Index == image {
					params["image"] = img.Name
					ok = true
				}
			}
			if !ok {
				return ErrInput{Msg: "BMC не видит такого образа в папке, обновите список"}
			}
		}
		return p.bmc.Redirect(ctx, *found, image, start)
	})
}
