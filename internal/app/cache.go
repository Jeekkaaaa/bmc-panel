package app

import (
	"sync"
	"time"
)

// cached хранит результат медленного или хрупкого вызова (веб BMC) ttl времени.
type cached[T any] struct {
	mu  sync.Mutex
	val T
	at  time.Time
	ok  bool
}

func (c *cached[T]) get(ttl time.Duration, fresh bool, load func() (T, error)) (T, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.ok && !fresh && time.Since(c.at) < ttl {
		return c.val, nil
	}
	v, err := load()
	if err != nil {
		if c.ok {
			return c.val, err // старое значение есть, но вызывающий узнаёт об ошибке
		}
		return v, err
	}
	c.val, c.at, c.ok = v, time.Now(), true
	return v, nil
}

func (c *cached[T]) drop() {
	c.mu.Lock()
	c.ok = false
	c.mu.Unlock()
}
