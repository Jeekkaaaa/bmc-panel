package web

import (
	"context"
	"fmt"
	"net/url"
	"strconv"
	"strings"

	"bmc-panel/internal/bmc"
)

// Коды страницы «Images Redirection» (images_redirection_imp.js, index_imp.js).
const (
	mediaRemote    = 1   // MEDIA_TYPE: удалённые носители (локальных у этой прошивки нет)
	shareNFS       = 0   // SHR_TYPE
	shareCIFS      = 1   //
	redirStop      = 0   // IMAGE_REDIRECT
	redirStart     = 1   //
	redirProgress  = 100 //
	mountErrStatus = "HAPI_STATUS -1"
)

func mediaKind(t int) string {
	switch t {
	case 1:
		return "cd"
	case 2:
		return "fd"
	case 4:
		return "hd"
	}
	return strconv.Itoa(t)
}

func mediaType(kind string) (int, error) {
	switch kind {
	case "cd":
		return 1, nil
	case "fd":
		return 2, nil
	case "hd":
		return 4, nil
	}
	return 0, fmt.Errorf("нет привода %q", kind)
}

func parseShare(r map[string]any) bmc.MediaShare {
	s := bmc.MediaShare{
		Enabled: num(r, "RMEDIAENABLE") == 1, Server: str(r, "IP_ADDR"), Path: str(r, "SRC_PATH"),
		User: str(r, "UNAME"), Domain: str(r, "DOMAIN_NAME"), Type: "nfs",
	}
	if num(r, "SHR_TYPE") == shareCIFS {
		s.Type = "cifs"
	}
	return s
}

func parseSlots(recs []map[string]any) []bmc.MediaSlot {
	out := make([]bmc.MediaSlot, 0, len(recs))
	for _, r := range recs {
		sl := bmc.MediaSlot{Kind: mediaKind(num(r, "IMAGE_TYPE")), Index: num(r, "IMAGE_TYPE_INDEX"), State: "idle"}
		switch st := num(r, "IMAGE_REDIRECT"); st {
		case redirStop:
		case redirStart:
			sl.State, sl.Image = "active", str(r, "IMAGE_NAME")
		case redirProgress:
			sl.State, sl.Image = "starting", str(r, "IMAGE_NAME")
		default:
			sl.State, sl.Code, sl.Image = "error", st, str(r, "IMAGE_NAME")
		}
		out = append(out, sl)
	}
	return out
}

func parseImages(recs []map[string]any) []bmc.MediaImage {
	out := make([]bmc.MediaImage, 0, len(recs))
	for _, r := range recs {
		out = append(out, bmc.MediaImage{Index: num(r, "IMAGE_INDEX"), Name: str(r, "IMAGE_NAME"), Kind: mediaKind(num(r, "IMAGE_TYPE"))})
	}
	return out
}

func (c *Client) RemoteMedia(ctx context.Context) (bmc.RemoteMedia, error) {
	m := bmc.RemoteMedia{Images: []bmc.MediaImage{}, Slots: []bmc.MediaSlot{}}
	cfg, err := c.Call(ctx, "getmediacfg", nil)
	if err != nil {
		return m, err
	}
	if len(cfg) > 0 {
		m.Share = parseShare(cfg[0])
	}
	if !m.Share.Enabled {
		return m, nil
	}
	slots, err := c.Call(ctx, "getrmediacfg", nil)
	if err != nil {
		return m, err
	}
	m.Slots = parseSlots(slots)
	imgs, err := c.Call(ctx, "getrmediaimages", nil)
	switch {
	case err != nil && strings.Contains(err.Error(), mountErrStatus):
		m.MountError = true
	case err != nil:
		return m, err
	default:
		m.Images = parseImages(imgs)
	}
	return m, nil
}

// SetMediaShare сохраняет общую папку. BMC сохранённый пароль не отдаёт (PWORD приходит пустым),
// а без пароля Samba отвечает кодом 0x9A — поэтому пароль Samba нужен при каждом сохранении.
func (c *Client) SetMediaShare(ctx context.Context, s bmc.MediaShare) error {
	_, err := c.Call(ctx, "setmediacfg", shareForm(s))
	return err
}

func shareForm(s bmc.MediaShare) url.Values {
	t, en := shareNFS, 0
	if s.Type == "cifs" {
		t = shareCIFS
	}
	if s.Enabled {
		en = 1
	}
	f := url.Values{
		"RMEDIAENABLE": {strconv.Itoa(en)}, "IP_ADDR": {s.Server}, "SRC_PATH": {s.Path},
		"SHR_TYPE": {strconv.Itoa(t)}, "UNAME": {""}, "PWORD": {""}, "DOMAIN_NAME": {""},
	}
	if t == shareCIFS {
		f.Set("UNAME", s.User)
		f.Set("PWORD", s.Password)
		f.Set("DOMAIN_NAME", s.Domain)
	}
	return f
}

// Redirect: для подключения IMAGE_INDEX — номер образа из списка, для отключения — номер привода,
// как делает страница BMC.
func (c *Client) Redirect(ctx context.Context, slot bmc.MediaSlot, image int, start bool) error {
	t, err := mediaType(slot.Kind)
	if err != nil {
		return err
	}
	idx, bit := slot.Index, 0
	if start {
		idx, bit = image, 1
	}
	_, err = c.Call(ctx, "startredirection", url.Values{
		"MEDIA_TYPE": {strconv.Itoa(mediaRemote)}, "IMAGE_TYPE": {strconv.Itoa(t)},
		"IMAGE_INDEX": {strconv.Itoa(idx)}, "START_BIT": {strconv.Itoa(bit)},
	})
	return err
}
