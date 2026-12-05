package app

import (
	"strings"
	"unicode"
	"unicode/utf8"
)

// Название сервера и правила сборки RD450x в корпусе ATX.
const (
	KVServerName = "server_name"
	KVServerATX  = "server_atx" // auto | on | off

	DefaultServerName = "Сервер" // i18n-ignore: имя сервера — данные, его вводят для подтверждения
)

// ServerInfo — GET /api/server.
type ServerInfo struct {
	Name string `json:"name"`
	// ATX — режим правил ATX-сборки: auto (включены, если плата — RD450x), on, off.
	ATX       string `json:"atx"`
	ATXActive bool   `json:"atxActive"`
	Product   string `json:"product"` // модель из FRU, если уже прочитана
}

// ServerName — как называть сервер: в шапке, во вкладке и для подтверждения опасных действий.
func (p *Panel) ServerName() string {
	if n, _ := p.store.Get(KVServerName); n != "" {
		return n
	}
	if p.opt.Fake {
		return "RD450x" // заглушка изображает этот сервер
	}
	return DefaultServerName
}

func (p *Panel) atxMode() string {
	switch m, _ := p.store.Get(KVServerATX); m {
	case "on", "off":
		return m
	}
	return "auto"
}

// atx — показывать ли датчики и записи, ложные для RD450x в ATX-корпусе, как известные.
func (p *Panel) atx() bool {
	switch p.atxMode() {
	case "on":
		return true
	case "off":
		return false
	}
	if p.opt.Fake {
		return true // заглушка повторяет RD450x в ATX-корпусе
	}
	p.mu.RLock()
	prod := p.inventory.Product
	p.mu.RUnlock()
	return IsRD450x(prod)
}

// IsRD450x — плата, для которой написаны правила ATX-сборки.
func IsRD450x(product string) bool {
	return strings.Contains(strings.ToUpper(product), "RD450X")
}

func (p *Panel) Server() ServerInfo {
	p.mu.RLock()
	prod := p.inventory.Product
	p.mu.RUnlock()
	return ServerInfo{Name: p.ServerName(), ATX: p.atxMode(), ATXActive: p.atx(), Product: strings.TrimSpace(prod)}
}

// CheckServerName — название от 1 до 40 символов, без управляющих.
func CheckServerName(name string) error {
	name = strings.TrimSpace(name)
	if name == "" || utf8.RuneCountInString(name) > 40 {
		return ErrInput{Msg: "название сервера: от 1 до 40 символов"}
	}
	for _, r := range name {
		if unicode.IsControl(r) {
			return ErrInput{Msg: "в названии не должно быть переводов строки и табуляции"}
		}
	}
	return nil
}

// SetServer меняет название и режим правил ATX. Пустое поле — не менять.
func (p *Panel) SetServer(user, name, atx string) error {
	name = strings.TrimSpace(name)
	if name != "" {
		if err := CheckServerName(name); err != nil {
			return err
		}
	}
	if atx != "" && atx != "auto" && atx != "on" && atx != "off" {
		return ErrInput{Msg: "atx: auto, on или off"}
	}
	return p.audit(user, "server.set", map[string]string{"name": name, "atx": atx}, func() error {
		if name != "" {
			if err := p.store.Set(KVServerName, name); err != nil {
				return err
			}
		}
		if atx != "" {
			return p.store.Set(KVServerATX, atx)
		}
		return nil
	})
}
