package app

import (
	"time"

	"bmc-panel/internal/bmc"
	"bmc-panel/internal/domain"
)

// Учёт вентиляторов: когда каждый последний раз крутился. Вентилятор, который не крутился
// за время хранения истории, считается пустым разъёмом и скрывается (domain.Classify).

// noteFans запоминает крутящиеся вентиляторы. Для нового вентилятора время берётся из истории в базе,
// чтобы после перезапуска панели остановившийся вентилятор не приняли за пустой разъём.
func (p *Panel) noteFans(sensors []bmc.Sensor, now time.Time) {
	p.mu.Lock()
	defer p.mu.Unlock()
	if p.fanSpun == nil {
		p.fanSpun = map[string]time.Time{}
	}
	for _, s := range sensors {
		if s.Unit != "RPM" {
			continue
		}
		if _, ok := p.fanSpun[s.Name]; !ok {
			t, err := p.store.LastPositive(s.Name)
			if err != nil {
				p.log.Warn("история вентилятора", "sensor", s.Name, "err", err)
			}
			p.fanSpun[s.Name] = t
		}
		if s.Value != nil && *s.Value > 0 {
			p.fanSpun[s.Name] = now
		}
	}
}

// spun — вентиляторы, которые крутились за время хранения истории.
func (p *Panel) spun() map[string]bool {
	days := p.opt.HistoryDays
	if days <= 0 {
		days = 7
	}
	since := time.Now().AddDate(0, 0, -days)
	p.mu.RLock()
	defer p.mu.RUnlock()
	out := make(map[string]bool, len(p.fanSpun))
	for name, t := range p.fanSpun {
		if t.After(since) {
			out[name] = true
		}
	}
	return out
}

// emptyFans — вентиляторы на пустых разъёмах по последнему опросу.
func (p *Panel) emptyFans() map[string]bool {
	p.mu.RLock()
	raw := p.raw
	p.mu.RUnlock()
	return domain.EmptyFans(raw, p.spun())
}
