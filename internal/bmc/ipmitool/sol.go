package ipmitool

import (
	"context"
	"io"
	"os"

	"github.com/creack/pty"
)

type solSession struct {
	f      *os.File
	cancel context.CancelFunc
	done   chan struct{}
}

func (s *solSession) Read(p []byte) (int, error)  { return s.f.Read(p) }
func (s *solSession) Write(p []byte) (int, error) { return s.f.Write(p) }

// Close отправляет эскейп выхода ipmitool «~.», затем гасит процесс.
func (s *solSession) Close() error {
	_, _ = s.f.Write([]byte("\r~."))
	s.cancel()
	<-s.done
	return s.f.Close()
}

// SOL запускает `sol activate` в псевдотерминале. Перед этим снимает зависший сеанс,
// иначе BMC отвечает «SOL payload already active».
func (c *Client) SOL(ctx context.Context) (io.ReadWriteCloser, error) {
	_, _ = c.r.Run(ctx, "sol", "deactivate")
	sctx, cancel := context.WithCancel(context.Background())
	cmd := c.r.command(sctx, "sol", "activate")
	f, err := pty.Start(cmd)
	if err != nil {
		cancel()
		return nil, err
	}
	done := make(chan struct{})
	go func() { _ = cmd.Wait(); close(done) }()
	return &solSession{f: f, cancel: cancel, done: done}, nil
}
