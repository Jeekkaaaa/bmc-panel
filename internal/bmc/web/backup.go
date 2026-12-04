package web

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"mime/multipart"
	"net/http"
	"net/url"
	"strconv"
	"time"
)

// Как на странице BMC «Backup Configuration»: CONFIG_STATUS 1 — копия, 2 — восстановление;
// backuprestorestatus отвечает 0x0F, пока BMC работает, 0 — готово, иное — код ошибки.
const (
	configBackup  = 1
	configRestore = 2
	configBusy    = 0x0F
	configWait    = 3 * time.Minute
)

// ConfigBackup отмечает все разделы, просит BMC собрать копию, ждёт и скачивает /config.bak.
func (c *Client) ConfigBackup(ctx context.Context) ([]byte, error) {
	recs, err := c.Call(ctx, "getbackupcfg", nil)
	if err != nil {
		return nil, err
	}
	sel := 0
	for _, r := range recs {
		if _, ok := r["SELECTOR"]; ok {
			sel |= 1 << num(r, "SELECTOR")
		}
	}
	if sel == 0 {
		return nil, fmt.Errorf("BMC не назвал разделов для копии")
	}
	if _, err := c.Call(ctx, "setbackupcfg", url.Values{"BACKUP_SELECTOR": {strconv.Itoa(sel)}}); err != nil {
		return nil, fmt.Errorf("выбор разделов: %w", err)
	}
	if err := c.runConfigTask(ctx, configBackup); err != nil {
		return nil, err
	}
	data, err := c.send(ctx, http.MethodGet, "/config.bak", nil)
	if err != nil {
		return nil, fmt.Errorf("скачивание копии: %w", err)
	}
	if !bytes.HasPrefix(data, []byte("$$$Version=")) {
		return nil, fmt.Errorf("BMC отдал не копию настроек")
	}
	return data, nil
}

// ConfigRestore загружает файл туда же, куда его кладёт страница BMC (/tmp/conf.bak),
// и запускает восстановление.
func (c *Client) ConfigRestore(ctx context.Context, data []byte) error {
	_, err := c.send(ctx, http.MethodPost, "/page/file_upload.html?SOURCE=ConfigFile", func() (io.Reader, string) {
		var buf bytes.Buffer
		w := multipart.NewWriter(&buf)
		part, _ := w.CreateFormFile("/tmp/conf.bak", "config.bak")
		_, _ = part.Write(data)
		_ = w.Close()
		return &buf, w.FormDataContentType()
	})
	if err != nil {
		return fmt.Errorf("загрузка копии в BMC: %w", err)
	}
	return c.runConfigTask(ctx, configRestore)
}

func (c *Client) runConfigTask(ctx context.Context, task int) error {
	if _, err := c.Call(ctx, "setbackuprestorecfg", url.Values{"CONFIG_STATUS": {strconv.Itoa(task)}}); err != nil {
		return err
	}
	ctx, cancel := context.WithTimeout(ctx, configWait)
	defer cancel()
	for {
		recs, err := c.Call(ctx, "backuprestorestatus", nil)
		if err != nil {
			return err
		}
		st := -1
		if len(recs) > 0 {
			st = num(recs[0], "STATUS")
		}
		switch st {
		case 0:
			return nil
		case configBusy:
		default:
			return fmt.Errorf("BMC ответил кодом 0x%02X", st)
		}
		select {
		case <-ctx.Done():
			return fmt.Errorf("BMC не закончил за %s", configWait)
		case <-time.After(2 * time.Second):
		}
	}
}

// send — запрос не к RPC, а к файлу BMC с куки сессии. body строит тело заново на каждую попытку.
func (c *Client) send(ctx context.Context, method, path string, body func() (io.Reader, string)) ([]byte, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	t := c.target()
	for attempt := 0; attempt < 2; attempt++ {
		if c.cookie == "" || c.host != t.Host {
			if err := c.login(ctx, t); err != nil {
				return nil, err
			}
		}
		var rd io.Reader = http.NoBody
		ctype := ""
		if body != nil {
			rd, ctype = body()
		}
		req, err := http.NewRequestWithContext(ctx, method, "https://"+c.host+path, rd)
		if err != nil {
			return nil, err
		}
		if ctype != "" {
			req.Header.Set("Content-Type", ctype)
		}
		req.Header.Set("Cookie", "SessionCookie="+c.cookie)
		req.Header.Set("CSRFTOKEN", c.csrf)
		resp, err := c.http.Do(req)
		if err != nil {
			return nil, err
		}
		b, err := io.ReadAll(io.LimitReader(resp.Body, 8<<20))
		resp.Body.Close()
		if err != nil {
			return nil, err
		}
		switch resp.StatusCode {
		case http.StatusOK:
			return b, nil
		case http.StatusUnauthorized, http.StatusForbidden:
			c.cookie = ""
			continue
		default:
			return nil, fmt.Errorf("BMC %s: HTTP %d", path, resp.StatusCode)
		}
	}
	return nil, errSession
}
