package main

import (
	"sync"

	"bmc-panel/internal/platform/config"
	"bmc-panel/internal/platform/store"
)

// creds — учётка BMC, через которую работает панель. Из окружения (BMC_USER/BMC_PASSWORD),
// иначе — сохранённая мастером в базе. Мастер меняет её на ходу: клиенты BMC читают её при каждом вызове.
type creds struct {
	mu   sync.RWMutex
	user string
	pass string
	st   *store.Store
}

const (
	kvBMCUser = "bmc_user"
	kvBMCPass = "bmc_password"
)

func loadCreds(cfg config.Config, st *store.Store) *creds {
	c := &creds{user: cfg.BMCUser, pass: cfg.BMCPassword, st: st}
	if c.user == "" && c.pass == "" {
		c.user, _ = st.Get(kvBMCUser)
		c.pass, _ = st.Get(kvBMCPass)
	}
	return c
}

func (c *creds) get() (user, pass string) {
	c.mu.RLock()
	defer c.mu.RUnlock()
	return c.user, c.pass
}

func (c *creds) User() string { u, _ := c.get(); return u }

func (c *creds) set(user, pass string) error {
	if err := c.st.Set(kvBMCUser, user); err != nil {
		return err
	}
	if err := c.st.Set(kvBMCPass, pass); err != nil {
		return err
	}
	c.mu.Lock()
	c.user, c.pass = user, pass
	c.mu.Unlock()
	return nil
}

func (c *creds) configured() bool { u, p := c.get(); return u != "" && p != "" }
