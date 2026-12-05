package app

import (
	"fmt"
	"strings"
	"time"

	"bmc-panel/internal/bmc"
	"bmc-panel/internal/domain"
	"bmc-panel/internal/platform/store"
)

type BMCInfo struct {
	Host      string     `json:"host"`
	Reachable bool       `json:"reachable"`
	LastOK    *time.Time `json:"lastOk"`
	Error     string     `json:"error"`
	Fake      bool       `json:"fake"`
}

type State struct {
	BMC     BMCInfo         `json:"bmc"`
	Power   string          `json:"power"` // on, off, unknown
	Chassis bmc.Chassis     `json:"chassis"`
	Health  []domain.Health `json:"health"`
	Overall domain.Status   `json:"overall"`
}

func (p *Panel) State() State {
	p.mu.RLock()
	ch, raw, inv, last, errText := p.chassis, p.raw, p.inventory, p.lastOK, p.lastErr
	p.mu.RUnlock()
	st := State{BMC: BMCInfo{Host: p.opt.Host(), Error: errText, Fake: p.opt.Fake && !p.opt.Demo}, Power: "unknown", Chassis: ch}
	if !last.IsZero() {
		st.BMC.LastOK = &last
		// Один медленный опрос (sensor у BMC идёт до 30 с) не должен давать «нет связи».
		st.BMC.Reachable = time.Since(last) < max(p.opt.Poll*4, 90*time.Second)
	}
	if !st.BMC.Reachable {
		st.Overall = domain.StatusOff
		st.Health = []domain.Health{}
		return st
	}
	st.Power = map[bool]string{true: "on", false: "off"}[ch.PowerOn]
	atx := p.atx()
	st.Health = domain.Summary(ch, domain.Classify(raw, p.hidden(), atx, p.spun()), inv, atx)
	st.Overall = domain.Overall(st.Health)
	return st
}

func (p *Panel) Sensors() []domain.Sensor {
	p.mu.RLock()
	raw := p.raw
	p.mu.RUnlock()
	return p.withOriginals(domain.Classify(raw, p.hidden(), p.atx(), p.spun()))
}

type Series struct {
	Name   string        `json:"name"`
	Unit   string        `json:"unit"`
	Points []store.Point `json:"points"`
}

var periods = map[string]time.Duration{"1h": time.Hour, "6h": 6 * time.Hour, "24h": 24 * time.Hour, "7d": 7 * 24 * time.Hour}

func (p *Panel) History(names []string, period string) ([]Series, error) {
	d, ok := periods[period]
	if !ok {
		return nil, fmt.Errorf("период: 1h, 6h, 24h или 7d")
	}
	if len(names) > 8 {
		return nil, fmt.Errorf("не больше 8 датчиков за раз")
	}
	units := map[string]string{}
	for _, s := range p.Sensors() {
		units[s.Name] = s.Unit
	}
	out := make([]Series, 0, len(names))
	for _, n := range names {
		pts, err := p.store.History(n, time.Now().Add(-d), 300)
		if err != nil {
			return nil, err
		}
		out = append(out, Series{Name: n, Unit: units[n], Points: pts})
	}
	return out, nil
}

type DIMMView struct {
	bmc.DIMM
	Temp *float64 `json:"temp"`
}

type PCIeView struct {
	bmc.PCIe
	Name string `json:"name"`
}

type InventoryView struct {
	bmc.Inventory
	ReadAt *time.Time `json:"readAt"` // когда состав прочитан у BMC
	DIMMs  []DIMMView `json:"dimms"`
	PCIe   []PCIeView `json:"pcie"`
}

// Inventory дополняет состав температурами модулей и именами устройств PCIe.
func (p *Panel) Inventory() InventoryView {
	p.mu.RLock()
	inv, raw, at := p.inventory, p.raw, p.invAt
	p.mu.RUnlock()
	temps := map[string]*float64{}
	for _, s := range raw {
		temps[s.Name] = s.Value
	}
	v := InventoryView{Inventory: inv, DIMMs: []DIMMView{}, PCIe: []PCIeView{}}
	if !at.IsZero() {
		v.ReadAt = &at
	}
	for _, d := range inv.DIMMs {
		// «CPU1 A0» ↔ датчик «CPU1 DIMM A0»
		key := strings.Replace(d.Slot, " ", " DIMM ", 1)
		v.DIMMs = append(v.DIMMs, DIMMView{DIMM: d, Temp: temps[key]})
	}
	for _, x := range inv.PCIe {
		v.PCIe = append(v.PCIe, PCIeView{PCIe: x, Name: domain.PCIeName(x.VendorID, x.DeviceID)})
	}
	if v.CPUs == nil {
		v.CPUs = []bmc.CPU{}
	}
	if v.Disks == nil {
		v.Disks = []bmc.Disk{}
	}
	return v
}
