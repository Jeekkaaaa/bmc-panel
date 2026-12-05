package app

import (
	"encoding/json"
	"time"

	"bmc-panel/internal/bmc"
	"bmc-panel/internal/domain"
)

// Исходные пороги датчиков. Заводские значения IPMI не отдаёт, поэтому панель запоминает пороги
// каждого датчика, какими увидела их в первый раз: при опросе и, на всякий случай, перед правкой.
// Страница датчиков подписывает под изменённым порогом прежнее значение и умеет его вернуть.

// noteBaselines запоминает пороги датчиков, которых ещё нет в базе.
func (p *Panel) noteBaselines(list []bmc.Sensor) {
	p.baseMu.Lock()
	defer p.baseMu.Unlock()
	if p.baseSeen == nil {
		saved, err := p.store.Baselines()
		if err != nil {
			p.log.Warn("исходные пороги", "err", err)
			return
		}
		p.baseSeen = make(map[string]bool, len(saved))
		for n := range saved {
			p.baseSeen[n] = true
		}
	}
	now := time.Now().Unix()
	for _, s := range list {
		if p.baseSeen[s.Name] {
			continue
		}
		b, err := json.Marshal(s.Thresholds)
		if err != nil {
			continue
		}
		if err := p.store.SaveBaseline(s.Name, string(b), now); err != nil {
			p.log.Warn("исходные пороги", "датчик", s.Name, "err", err)
			continue
		}
		p.baseSeen[s.Name] = true
	}
}

// withOriginals дописывает к датчикам их исходные пороги.
func (p *Panel) withOriginals(list []domain.Sensor) []domain.Sensor {
	saved, err := p.store.Baselines()
	if err != nil || len(saved) == 0 {
		return list
	}
	for i := range list {
		b, ok := saved[list[i].Name]
		if !ok {
			continue
		}
		var t bmc.Thresholds
		if json.Unmarshal([]byte(b.Thresholds), &t) != nil {
			continue
		}
		list[i].Original = &domain.Original{Thresholds: t, Since: time.Unix(b.TS, 0).UTC()}
	}
	return list
}
