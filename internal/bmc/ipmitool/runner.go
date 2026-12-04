// Package ipmitool ходит в BMC через утилиту ipmitool по IPMI lanplus.
// Пароль передаётся через окружение (IPMI_PASSWORD и ключ -E), в списке процессов его не видно.
package ipmitool

import (
	"bytes"
	"context"
	"fmt"
	"os/exec"
	"strings"
	"sync"
	"time"
)

// Target — куда и под кем подключаться.
type Target struct {
	Host     string
	User     string
	Password string
}

// Runner запускает ipmitool. BMC плохо переносит много одновременных сеансов,
// поэтому команды идут по одной.
type Runner struct {
	mu      sync.Mutex
	target  func() Target
	Bin     string
	Timeout time.Duration
}

func NewRunner(target func() Target) *Runner {
	return &Runner{target: target, Bin: "ipmitool", Timeout: 40 * time.Second}
}

func (r *Runner) baseArgs(t Target) []string {
	return []string{"-I", "lanplus", "-H", t.Host, "-U", t.User, "-E", "-N", "3", "-R", "2"}
}

func (r *Runner) command(ctx context.Context, args ...string) *exec.Cmd {
	t := r.target()
	cmd := exec.CommandContext(ctx, r.Bin, append(r.baseArgs(t), args...)...)
	cmd.Env = []string{"IPMI_PASSWORD=" + t.Password, "PATH=/usr/bin:/bin:/usr/sbin:/sbin"}
	return cmd
}

// Run выполняет команду и возвращает stdout.
func (r *Runner) Run(ctx context.Context, args ...string) (string, error) {
	r.mu.Lock()
	defer r.mu.Unlock()
	ctx, cancel := context.WithTimeout(ctx, r.Timeout)
	defer cancel()
	cmd := r.command(ctx, args...)
	var out, errb bytes.Buffer
	cmd.Stdout, cmd.Stderr = &out, &errb
	if err := cmd.Run(); err != nil {
		msg := strings.TrimSpace(errb.String())
		if msg == "" {
			msg = err.Error()
		}
		return out.String(), fmt.Errorf("ipmitool %s: %s", strings.Join(args, " "), msg)
	}
	return out.String(), nil
}
