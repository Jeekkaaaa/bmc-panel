// Package discovery находит BMC в сети: IPMI-пинг (RMCP/ASF Presence Ping, UDP 623)
// по подсетям и проверка кандидата. Подробности — docs/discovery.md.
package discovery

import (
	"context"
	"net"
	"net/netip"
	"sync"
	"time"
)

// presencePing — RMCP-заголовок (версия 6, класс ASF) и ASF Presence Ping (IANA 4542, тип 0x80).
var presencePing = []byte{0x06, 0x00, 0xff, 0x06, 0x00, 0x00, 0x11, 0xbe, 0x80, 0x2a, 0x00, 0x00}

// isPong — ответ ASF Presence Pong (тип 0x40).
func isPong(b []byte) bool {
	return len(b) >= 9 && b[0] == 0x06 && b[3] == 0x06 && b[8] == 0x40
}

// Ping спрашивает один адрес. true — ответил как BMC.
func Ping(ctx context.Context, ip string, timeout time.Duration) bool {
	var d net.Dialer
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	c, err := d.DialContext(ctx, "udp", net.JoinHostPort(ip, "623"))
	if err != nil {
		return false
	}
	defer c.Close()
	dl, _ := ctx.Deadline()
	_ = c.SetDeadline(dl)
	if _, err := c.Write(presencePing); err != nil {
		return false
	}
	buf := make([]byte, 64)
	n, err := c.Read(buf)
	return err == nil && isPong(buf[:n])
}

// hosts — все адреса подсети без сети и широковещательного. Больше /22 не сканируем.
func hosts(cidr string) ([]string, error) {
	p, err := netip.ParsePrefix(cidr)
	if err != nil {
		return nil, err
	}
	p = p.Masked()
	if !p.Addr().Is4() || p.Bits() < 22 {
		return nil, &net.ParseError{Type: "подсеть IPv4 не больше /22", Text: cidr}
	}
	var out []string
	for a := p.Addr().Next(); p.Contains(a); a = a.Next() {
		if !p.Contains(a.Next()) {
			break // широковещательный
		}
		out = append(out, a.String())
	}
	return out, nil
}

// Scan пингует подсети параллельно и возвращает ответившие адреса.
func Scan(ctx context.Context, cidrs []string, timeout time.Duration) ([]string, error) {
	var all []string
	for _, c := range cidrs {
		h, err := hosts(c)
		if err != nil {
			return nil, err
		}
		all = append(all, h...)
	}
	var (
		mu    sync.Mutex
		found []string
		wg    sync.WaitGroup
		sem   = make(chan struct{}, 64)
	)
	for _, ip := range all {
		wg.Add(1)
		sem <- struct{}{}
		go func(ip string) {
			defer wg.Done()
			defer func() { <-sem }()
			if Ping(ctx, ip, timeout) {
				mu.Lock()
				found = append(found, ip)
				mu.Unlock()
			}
		}(ip)
	}
	wg.Wait()
	return found, nil
}

// pingRTT — ответил ли адрес как BMC и за сколько.
func pingRTT(ctx context.Context, ip string, timeout time.Duration) (time.Duration, bool) {
	t := time.Now()
	ok := Ping(ctx, ip, timeout)
	return time.Since(t), ok
}

// ScanEach — то же, что Scan, но сообщает ход (done из total) и каждого ответившего сразу.
// Колбэки зовутся из разных горутин.
func ScanEach(ctx context.Context, cidrs []string, timeout time.Duration,
	progress func(done, total int), found func(ip string, rtt time.Duration)) error {
	var all []string
	for _, c := range cidrs {
		h, err := hosts(c)
		if err != nil {
			return err
		}
		all = append(all, h...)
	}
	var (
		mu   sync.Mutex
		done int
		wg   sync.WaitGroup
		sem  = make(chan struct{}, 64)
	)
	progress(0, len(all))
	for _, ip := range all {
		if ctx.Err() != nil {
			break
		}
		wg.Add(1)
		sem <- struct{}{}
		go func(ip string) {
			defer wg.Done()
			defer func() { <-sem }()
			if rtt, ok := pingRTT(ctx, ip, timeout); ok {
				found(ip, rtt)
			}
			mu.Lock()
			done++
			n := done
			mu.Unlock()
			progress(n, len(all))
		}(ip)
	}
	wg.Wait()
	return ctx.Err()
}
