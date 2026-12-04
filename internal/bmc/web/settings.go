package web

import (
	"context"
	"fmt"
	"math/bits"
	"net/url"
	"regexp"
	"strconv"
	"strings"

	"bmc-panel/internal/bmc"
)

func orNA(v int) int {
	if v == na32 {
		return -1
	}
	return v
}

func parseServices(recs []map[string]any) []bmc.Service {
	out := make([]bmc.Service, 0, len(recs))
	for _, r := range recs {
		out = append(out, bmc.Service{
			ID: num(r, "SERVICEID"), Name: str(r, "SERVICENAME"), Enabled: num(r, "STATE") == 1,
			Iface: str(r, "IFCNAME"), NSPort: orNA(num(r, "NSPORT")), SecPort: orNA(num(r, "SECPORT")),
			Timeout: orNA(num(r, "SERVICE_TIMEOUT")),
		})
	}
	return out
}

func (c *Client) Services(ctx context.Context) ([]bmc.Service, error) {
	recs, err := c.Call(ctx, "getallservicescfg", nil)
	if err != nil {
		return nil, err
	}
	return parseServices(recs), nil
}

func back(v int) string {
	if v < 0 {
		return strconv.Itoa(na32)
	}
	return strconv.Itoa(v)
}

// SetService меняет состояние и тайм-аут службы. Порты и интерфейс остаются как были:
// их берём из текущих настроек, как делает сама страница BMC.
func (c *Client) SetService(ctx context.Context, s bmc.Service) error {
	recs, err := c.Call(ctx, "getallservicescfg", nil)
	if err != nil {
		return err
	}
	var raw map[string]any
	for _, r := range recs {
		if num(r, "SERVICEID") == s.ID {
			raw = r
		}
	}
	if raw == nil {
		return fmt.Errorf("нет службы с номером %d", s.ID)
	}
	_, err = c.Call(ctx, "setservicecfg", serviceForm(raw, s))
	return err
}

// serviceForm собирает поля setservicecfg так же, как страница BMC (снято с родной страницы 04.12.2026):
//   - SERVICEBIT — номер бита, а не SERVICEID из getallservicescfg: у ssh SERVICEID 32, SERVICEBIT 5.
//     С SERVICEID BMC отвечает HAPI_STATUS 460 или 388;
//   - порты и интерфейс как были;
//   - MAXSESS без старшего бита «не редактируется», CURSESS как есть (в прошивке включено
//     управление сеансами, страница поле не показывает и шлёт сырое значение).
func serviceForm(raw map[string]any, s bmc.Service) url.Values {
	old := parseServices([]map[string]any{raw})[0]
	timeout := old.Timeout
	if old.Timeout >= 0 && s.Timeout > 0 {
		timeout = s.Timeout
	}
	state := "0"
	if s.Enabled {
		state = "1"
	}
	maxSess := num(raw, "MAXSESS")
	if maxSess != na8 {
		maxSess &= 0x7F
	}
	return url.Values{
		"SERVICEBIT": {strconv.Itoa(bits.TrailingZeros(uint(s.ID)))}, "STATE": {state}, "IFCNAME": {old.Iface},
		"NSPORT": {back(old.NSPort)}, "SECPORT": {back(old.SecPort)}, "SERVICE_TIMEOUT": {back(timeout)},
		"MAXSESS": {strconv.Itoa(maxSess)}, "CURSESS": {strconv.Itoa(num(raw, "CURSESS"))},
	}
}

func (c *Client) NTP(ctx context.Context) (bmc.NTP, error) {
	recs, err := c.Call(ctx, "getntpcfg", nil)
	if err != nil || len(recs) == 0 {
		return bmc.NTP{}, err
	}
	r := recs[0]
	return bmc.NTP{Enabled: num(r, "NTP_STATUS") == 1, Server1: str(r, "SERVER_NAME1"), Server2: str(r, "SERVER_NAME2")}, nil
}

func (c *Client) AuditLog(ctx context.Context) ([]string, error) {
	recs, err := c.Call(ctx, "getauditlog", nil)
	if err != nil {
		return nil, err
	}
	out := make([]string, 0, len(recs))
	for _, r := range recs {
		if l := str(r, "AUDIT_LOG"); l != "" {
			out = append(out, l)
		}
	}
	return out, nil
}

var hostRe = regexp.MustCompile(`^[A-Za-z0-9.-]{0,253}$`)

func (c *Client) SetNTP(ctx context.Context, n bmc.NTP) error {
	if !hostRe.MatchString(n.Server1) || !hostRe.MatchString(n.Server2) {
		return fmt.Errorf("сервер NTP: адрес или имя хоста")
	}
	if n.Enabled && n.Server1 == "" {
		return fmt.Errorf("для синхронизации нужен хотя бы один сервер")
	}
	en := "0"
	if n.Enabled {
		en = "1"
	}
	_, err := c.Call(ctx, "setntpcfg", url.Values{"NTPSERVER_NAME1": {n.Server1}, "NTPSERVER_NAME2": {n.Server2}, "ISNTPENABLE": {en}})
	return err
}

func trimSpaces(s string) string { return strings.Join(strings.Fields(s), " ") }
