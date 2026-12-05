package web

import (
	"context"
	"crypto/tls"
	"errors"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
)

// Target — адрес и учётка BMC.
type Target struct {
	Host     string
	User     string
	Password string
}

// Client держит одну веб-сессию на всю панель: у BMC мало слотов сессий.
type Client struct {
	target func() Target
	http   *http.Client

	mu       sync.Mutex
	host     string
	cookie   string
	csrf     string
	failedAt time.Time
	failErr  error
}

// pause — сколько не обращаться к вебу BMC после отказа. Слабый веб-сервер BMC
// под повторными запросами зависает окончательно, а странице панели не нужно ждать 30 с.
const pause = time.Minute

func New(target func() Target) *Client {
	return &Client{
		target: target,
		http: &http.Client{
			Timeout: 30 * time.Second,
			// Как и страница BMC, закрываем соединение после ответа: у lighttpd в прошивке
			// мало слотов, висящие keep-alive соединения их занимают.
			Transport: &http.Transport{TLSClientConfig: bmcTLS(), DisableKeepAlives: true},
		},
	}
}

// bmcTLS — настройки под lighttpd 1.4.23 в прошивке 2018 года: сертификат самоподписанный,
// а из шифров есть только обмен ключами RSA (AES256-GCM-SHA384), который Go не включает сам.
func bmcTLS() *tls.Config {
	return &tls.Config{
		InsecureSkipVerify: true, //nolint:gosec // проверять нечего, сертификат BMC самоподписанный
		MinVersion:         tls.VersionTLS12,
		CipherSuites: []uint16{
			tls.TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384, tls.TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256,
			tls.TLS_RSA_WITH_AES_256_GCM_SHA384, tls.TLS_RSA_WITH_AES_128_GCM_SHA256,
		},
	}
}

var (
	cookieRe = regexp.MustCompile(`'SESSION_COOKIE'\s*:\s*'([^']*)'`)
	csrfRe   = regexp.MustCompile(`'CSRFTOKEN'\s*:\s*'([^']*)'`)
)

func (c *Client) login(ctx context.Context, t Target) error {
	form := url.Values{"WEBVAR_USERNAME": {t.User}, "WEBVAR_PASSWORD": {t.Password}}
	body, err := c.post(ctx, t.Host, "/rpc/WEBSES/create.asp", form.Encode(), "", "")
	if err != nil {
		return err
	}
	ck, cs := cookieRe.FindStringSubmatch(body), csrfRe.FindStringSubmatch(body)
	if ck == nil || cs == nil || ck[1] == "" || ck[1] == "Failure_Login_IPMI_Then_LDAP_then_Active_Directory_Radius" {
		return fmt.Errorf("BMC не пустил в веб-интерфейс: проверьте учётку")
	}
	c.host, c.cookie, c.csrf = t.Host, ck[1], cs[1]
	return nil
}

func (c *Client) post(ctx context.Context, host, path, form, cookie, csrf string) (string, error) {
	// Пустой вызов уходит с Content-Length: 0. Без заголовка BMC отвечает 411,
	// а на тело из пробела обработчик BMC зависает и со временем вешает весь веб-сервер.
	var body io.Reader = http.NoBody
	if form != "" {
		body = strings.NewReader(form)
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, "https://"+host+path, body)
	if err != nil {
		return "", err
	}
	req.Header.Set("Content-Type", "application/x-www-form-urlencoded")
	if cookie != "" {
		req.Header.Set("Cookie", "SessionCookie="+cookie)
		req.Header.Set("CSRFTOKEN", csrf)
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return "", err
	}
	defer resp.Body.Close()
	b, err := io.ReadAll(io.LimitReader(resp.Body, 4<<20))
	if err != nil {
		return "", err
	}
	if resp.StatusCode == http.StatusUnauthorized || resp.StatusCode == http.StatusForbidden {
		return "", errSession
	}
	if resp.StatusCode != http.StatusOK {
		return "", fmt.Errorf("BMC %s: HTTP %d", path, resp.StatusCode)
	}
	return string(b), nil
}

var errSession = fmt.Errorf("сессия BMC истекла")

// Call вызывает /rpc/<method>.asp, при истёкшей сессии входит заново один раз.
func (c *Client) Call(ctx context.Context, method string, params url.Values) ([]map[string]any, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.failErr != nil && time.Since(c.failedAt) < pause {
		return nil, fmt.Errorf("веб-интерфейс BMC не отвечает, повтор через минуту: %w", c.failErr)
	}
	recs, err := c.call(ctx, method, params)
	if err != nil && isTransport(err) {
		c.failedAt, c.failErr = time.Now(), err
	} else {
		c.failErr = nil
	}
	return recs, err
}

// isTransport — BMC не ответил (тайм-аут, обрыв), а не отказал по существу.
func isTransport(err error) bool {
	var ne net.Error
	return errors.As(err, &ne) || errors.Is(err, context.DeadlineExceeded) || errors.Is(err, io.EOF)
}

func (c *Client) call(ctx context.Context, method string, params url.Values) ([]map[string]any, error) {
	t := c.target()
	for attempt := 0; attempt < 2; attempt++ {
		if c.cookie == "" || c.host != t.Host {
			if err := c.login(ctx, t); err != nil {
				return nil, err
			}
		}
		body, err := c.post(ctx, c.host, "/rpc/"+method+".asp", params.Encode(), c.cookie, c.csrf)
		if err == errSession || (err == nil && strings.Contains(body, "Invalid CSRF")) {
			c.cookie = ""
			continue
		}
		if err != nil {
			return nil, err
		}
		return parseRecords(body)
	}
	return nil, errSession
}

// Close завершает веб-сессию, чтобы не занимать слот BMC. Ждёт не дольше ctx: запрос к вебу
// BMC держит блокировку до 30 секунд и больше, и остановка панели ждала его целиком, пока
// systemd не добивал её. Не успели — сессия BMC истечёт сама.
func (c *Client) Close(ctx context.Context) {
	done := make(chan struct{})
	go func() {
		defer close(done)
		c.mu.Lock()
		defer c.mu.Unlock()
		if c.cookie != "" && ctx.Err() == nil {
			_, _ = c.post(ctx, c.host, "/rpc/WEBSES/logout.asp", "", c.cookie, c.csrf)
			c.cookie = ""
		}
	}()
	select {
	case <-done:
	case <-ctx.Done():
	}
}

// Identify без входа смотрит заглавную страницу веба BMC и возвращает её заголовок
// (у RD450x — «Megarac SP») и производителя, если его видно. ok — веб ответил.
func Identify(ctx context.Context, host string) (title, vendor string, ok bool) {
	c := &http.Client{Timeout: 6 * time.Second, Transport: &http.Transport{TLSClientConfig: bmcTLS(), DisableKeepAlives: true}}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, "https://"+host+"/", http.NoBody)
	if err != nil {
		return "", "", false
	}
	resp, err := c.Do(req)
	if err != nil {
		return "", "", false
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(io.LimitReader(resp.Body, 256<<10))
	page := string(b)
	if m := titleRe.FindStringSubmatch(page); m != nil {
		title = strings.TrimSpace(m[1])
	}
	low := strings.ToLower(page)
	for _, v := range vendors {
		if strings.Contains(low, v[0]) {
			vendor = v[1]
			break
		}
	}
	return title, vendor, true
}

var titleRe = regexp.MustCompile(`(?is)<title>\s*([^<]{1,80})`)

// vendors — метка на заглавной странице → производитель BMC.
var vendors = [][2]string{
	{"american megatrends", "AMI MegaRAC"}, {"megarac", "AMI MegaRAC"},
	{"supermicro", "Supermicro"}, {"idrac", "Dell iDRAC"}, {"integrated lights-out", "HPE iLO"},
	{"xclarity", "Lenovo XClarity"}, {"openbmc", "OpenBMC"},
}
