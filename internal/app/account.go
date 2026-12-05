package app

import (
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"
)

// Учётка панели после мастера: смена пароля и имени, одноразовые коды, сеансы.
// Учётку из окружения (PANEL_PASSWORD, PANEL_PASSWORD_HASH) панель не меняет: её правят в файле настроек.

var errEnvAccount = ErrConflict{Msg: "учётка задана в файле настроек службы (/etc/bmc-panel.env): меняйте её там"}

// SessionInfo — сеанс для страницы учётки. ID — начало хеша токена: по нему сеанс завершают.
type SessionInfo struct {
	ID      string     `json:"id"`
	Current bool       `json:"current"`
	Created *time.Time `json:"created"`
	IP      string     `json:"ip"`
	Agent   string     `json:"agent"`
}

const sessionIDLen = 16

// Sessions — живые сеансы; currentHash — хеш токена того, кто спрашивает.
func (p *Panel) Sessions(currentHash string) ([]SessionInfo, error) {
	list, err := p.store.Sessions()
	if err != nil {
		return nil, err
	}
	out := make([]SessionInfo, 0, len(list))
	for _, s := range list {
		x := SessionInfo{ID: s.Hash[:min(sessionIDLen, len(s.Hash))], Current: s.Hash == currentHash, IP: s.IP, Agent: s.Agent}
		if !s.Created.IsZero() {
			t := s.Created
			x.Created = &t
		}
		out = append(out, x)
	}
	return out, nil
}

// EndSession завершает чужой сеанс по ID. Свой завершают выходом.
func (p *Panel) EndSession(user, id, currentHash string) error {
	if len(id) != sessionIDLen {
		return ErrInput{Msg: "нет такого сеанса"}
	}
	if strings.HasPrefix(currentHash, id) {
		return ErrInput{Msg: "это ваш сеанс: чтобы его завершить, нажмите «Выйти»"}
	}
	list, err := p.store.Sessions()
	if err != nil {
		return err
	}
	for _, s := range list {
		if strings.HasPrefix(s.Hash, id) {
			return p.audit(user, "account.session.end", map[string]any{"ip": s.IP}, func() error { return p.store.DeleteSession(s.Hash) })
		}
	}
	return ErrInput{Msg: "сеанс уже завершён"}
}

// EndOtherSessions завершает все сеансы, кроме того, из которого пришёл запрос.
func (p *Panel) EndOtherSessions(user, currentHash string) error {
	return p.audit(user, "account.session.end-others", nil, func() error { return p.store.DeleteOtherSessions(currentHash) })
}

// ChangePanelPassword меняет пароль (текущий уже проверен) и завершает остальные сеансы.
func (p *Panel) ChangePanelPassword(envAccount bool, user, pass, currentHash string) error {
	if envAccount {
		return errEnvAccount
	}
	if err := CheckPanelPassword(user, pass); err != nil {
		return err
	}
	h, err := bcrypt.GenerateFromPassword([]byte(pass), 12)
	if err != nil {
		return err
	}
	return p.audit(user, "account.password", nil, func() error {
		if err := p.store.Set(KVPanelHash, string(h)); err != nil {
			return err
		}
		return p.store.DeleteOtherSessions(currentHash)
	})
}

// RenamePanelUser меняет имя для входа; открытые сеансы остаются.
func (p *Panel) RenamePanelUser(envAccount bool, user, name string) error {
	if envAccount {
		return errEnvAccount
	}
	name = strings.TrimSpace(name)
	if err := CheckPanelPassword(name, strings.Repeat("x", panelPasswordMin)); err != nil {
		return err
	}
	return p.audit(user, "account.rename", map[string]any{"name": name}, func() error {
		if err := p.store.Set(KVPanelUser, name); err != nil {
			return err
		}
		return p.store.RenameSessionsUser(name)
	})
}

// EnableTOTP сохраняет подтверждённый кодом секрет.
func (p *Panel) EnableTOTP(user, encoded string) error {
	p.setup.mu.Lock()
	p.setup.totp = nil
	p.setup.mu.Unlock()
	return p.audit(user, "account.totp.on", nil, func() error { return p.store.Set(KVPanelTOTP, encoded) })
}

// DisableTOTP выключает коды, включённые в панели (из окружения не выключить).
func (p *Panel) DisableTOTP(user string) error {
	return p.audit(user, "account.totp.off", nil, func() error { return p.store.Delete(KVPanelTOTP) })
}
