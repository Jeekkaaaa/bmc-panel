package web

import (
	"bytes"
	"context"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"

	"bmc-panel/internal/bmc"
)

// KVM берёт у BMC файл запуска JViewer (/Java/jviewer.jnlp). В нём одноразовый ключ сессии KVM,
// поэтому файл запрашивается при каждом открытии экрана, а не хранится.
func (c *Client) KVM(ctx context.Context) (bmc.KVMLaunch, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.failErr != nil && time.Since(c.failedAt) < pause {
		return bmc.KVMLaunch{}, fmt.Errorf("веб-интерфейс BMC не отвечает, повтор через минуту: %w", c.failErr)
	}
	b, err := c.jnlp(ctx)
	if err != nil && isTransport(err) {
		c.failedAt, c.failErr = time.Now(), err
	} else {
		c.failErr = nil
	}
	if err != nil {
		return bmc.KVMLaunch{}, err
	}
	return bmc.KVMLaunch{JNLP: b, Fetch: c.fetch}, nil
}

func (c *Client) jnlp(ctx context.Context) ([]byte, error) {
	t := c.target()
	for attempt := 0; attempt < 2; attempt++ {
		if c.cookie == "" || c.host != t.Host {
			if err := c.login(ctx, t); err != nil {
				return nil, err
			}
		}
		b, err := c.get(ctx, "/Java/jviewer.jnlp?EXTRNIP="+url.QueryEscape(c.host)+"&JNLPSTR=JViewer", c.cookie)
		if err == errSession || (err == nil && !validJNLP(b)) {
			// Вместо файла пришла страница входа или пустой шаблон без jar:
			// так BMC отвечает на сессию, оставшуюся от его прошлого запуска.
			c.cookie = ""
			continue
		}
		return b, err
	}
	return nil, fmt.Errorf("BMC не отдал файл запуска KVM")
}

// validJNLP — файл запуска, а не страница входа или пустой шаблон.
func validJNLP(b []byte) bool {
	return bytes.Contains(b, []byte("<jnlp")) && bytes.Contains(b, []byte("<jar "))
}

// fetch скачивает файл клиента (jar). Ходит только на тот же BMC.
func (c *Client) fetch(ctx context.Context, raw string) ([]byte, error) {
	u, err := url.Parse(raw)
	if err != nil {
		return nil, err
	}
	c.mu.Lock()
	host, cookie := c.host, c.cookie
	c.mu.Unlock()
	if u.Hostname() != host {
		return nil, fmt.Errorf("файл клиента KVM не с BMC: %s", u.Host)
	}
	return c.get(ctx, u.RequestURI(), cookie)
}

func (c *Client) get(ctx context.Context, path, cookie string) ([]byte, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://"+c.host+path, http.NoBody)
	if err != nil {
		return nil, err
	}
	if cookie != "" {
		req.Header.Set("Cookie", "SessionCookie="+cookie)
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	if resp.StatusCode == http.StatusUnauthorized || resp.StatusCode == http.StatusForbidden {
		return nil, errSession
	}
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("BMC %s: HTTP %d", strings.SplitN(path, "?", 2)[0], resp.StatusCode)
	}
	return io.ReadAll(io.LimitReader(resp.Body, 32<<20))
}
