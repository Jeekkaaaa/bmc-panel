package app

import (
	"context"
	"time"

	"bmc-panel/internal/domain"
	"bmc-panel/internal/platform/store"
)

// bmcLogEvery — как часто панель забирает журнал входов у BMC: он живёт в памяти BMC
// и пропадает при перезапуске, поэтому копится в базе панели.
const bmcLogEvery = 15 * time.Minute

// BMCLogView — журнал входов в BMC.
type BMCLogView struct {
	Items    []domain.BMCLogin `json:"items"`
	SyncedAt *time.Time        `json:"syncedAt"` // когда последний раз забрали у BMC
	Error    string            `json:"error"`    // почему не забрали сейчас; показывается сохранённое
}

// syncBMCLog забирает журнал у BMC и дописывает новые строки в базу.
func (p *Panel) syncBMCLog(ctx context.Context) error {
	p.logMu.Lock()
	defer p.logMu.Unlock()
	lines, err := p.bmc.AuditLog(ctx)
	if err != nil {
		p.logErr = err.Error()
		return err
	}
	p.mu.RLock()
	off := p.offset
	p.mu.RUnlock()
	now := time.Now()
	rows := make([]store.BMCLogLine, 0, len(lines))
	for _, l := range lines {
		if e, ok := domain.ParseBMCLog(l, off, now); ok {
			rows = append(rows, store.BMCLogLine{Time: e.Time, Line: l})
		}
	}
	if _, err := p.store.AddBMCLog(rows); err != nil {
		return err
	}
	p.logSynced, p.logErr = now, ""
	return nil
}

// BMCLog — сохранённый журнал входов; fresh — сначала забрать новое у BMC.
func (p *Panel) BMCLog(ctx context.Context, fresh bool) (BMCLogView, error) {
	p.logMu.Lock()
	stale := time.Since(p.logSynced) > bmcLogEvery
	p.logMu.Unlock()
	if fresh || stale {
		_ = p.syncBMCLog(ctx) // ошибку покажем в Error, сохранённое отдадим всё равно
	}
	rows, err := p.store.BMCLog(500)
	if err != nil {
		return BMCLogView{}, err
	}
	p.mu.RLock()
	off := p.offset
	p.mu.RUnlock()
	v := BMCLogView{Items: make([]domain.BMCLogin, 0, len(rows))}
	for _, r := range rows {
		e, _ := domain.ParseBMCLog(r.Line, off, r.Time.Add(time.Hour))
		e.Time = r.Time // время посчитано при сохранении, год уже верный
		v.Items = append(v.Items, e)
	}
	p.logMu.Lock()
	if !p.logSynced.IsZero() {
		t := p.logSynced.UTC()
		v.SyncedAt = &t
	}
	v.Error = p.logErr
	p.logMu.Unlock()
	return v, nil
}
