package domain

import (
	"strings"
	"time"

	"bmc-panel/internal/bmc"
)

// Kind — вид датчика для группировки в интерфейсе.
type Kind string

const (
	KindTemp    Kind = "temp"
	KindFan     Kind = "fan"
	KindVolt    Kind = "volt"
	KindPower   Kind = "power"
	KindCurrent Kind = "current"
	KindOther   Kind = "other"
)

// Sensor — датчик с оценкой панели.
type Sensor struct {
	Name       string         `json:"name"`
	Kind       Kind           `json:"kind"`
	Value      *float64       `json:"value"`
	Unit       string         `json:"unit"`
	Status     Status         `json:"status"`
	Hidden     bool           `json:"hidden"`
	Note       string         `json:"note"`
	Thresholds bmc.Thresholds `json:"thresholds"`
	Original   *Original      `json:"original,omitempty"` // исходные пороги; nil — панель их ещё не запомнила
}

// Original — пороги датчика, какими панель увидела их в первый раз, до правок через панель.
// Заводские значения IPMI не отдаёт, поэтому точка отсчёта — первый опрос.
type Original struct {
	Thresholds bmc.Thresholds `json:"thresholds"`
	Since      time.Time      `json:"since"`
}

var units = map[string]struct {
	kind Kind
	unit string
}{
	"degrees C": {KindTemp, "°C"},
	"RPM":       {KindFan, "об/мин"},
	"Volts":     {KindVolt, "В"},
	"Watts":     {KindPower, "Вт"},
	"Amps":      {KindCurrent, "А"},
	"CFM":       {KindOther, "CFM"},
}

// atxNote — почему датчик ложный в корпусе ATX. Пусто — датчик настоящий.
func atxNote(name string, value *float64) string {
	switch {
	case strings.HasPrefix(name, "PSU1_"), strings.HasPrefix(name, "PSU2_"):
		return "серверного блока питания нет, стоит ATX"
	case name == "Inlet Amb Temp":
		return "датчика воздуха на входе нет"
	}
	return ""
}

// emptyNote — датчик пустого слота: так у любой платы, не только в ATX-сборке.
func emptyNote(name string, value *float64) string {
	switch {
	case strings.Contains(name, "DIMM") && !strings.Contains(name, "VR") && value != nil && *value == 0:
		return "слот пустой"
	case name == "SSD Temp" && value != nil && *value == 0:
		return "SSD в отсеке нет"
	}
	return ""
}

// fanNote — почему вентилятор скрыт. spun — вентиляторы, которые крутились за время хранения истории.
// Номера разъёмов не зашиты: пустой разъём узнаётся по тому, что вентилятор на нём ни разу не крутился.
func fanNote(s bmc.Sensor, spun map[string]bool) string {
	if s.Unit != "RPM" || spun[s.Name] {
		return ""
	}
	if s.Value == nil {
		return "вентилятора нет"
	}
	if *s.Value == 0 {
		return "разъём пустой"
	}
	return ""
}

// EmptyFans — вентиляторы на пустых разъёмах: их события в журнале ложные.
func EmptyFans(list []bmc.Sensor, spun map[string]bool) map[string]bool {
	out := map[string]bool{}
	for _, s := range list {
		if fanNote(s, spun) != "" {
			out[s.Name] = true
		}
	}
	return out
}

func ipmiStatus(s string) Status {
	switch s {
	case "ok":
		return StatusOK
	case "nc":
		return StatusWarn
	case "cr", "nr":
		return StatusCrit
	}
	return StatusOff
}

// Classify превращает датчики BMC в датчики панели. hiddenByUser — скрытые вручную (true)
// или показанные вручную, хотя они ложные (false). spun — вентиляторы, которые крутились
// за время хранения истории; остальные вентиляторы на нуле или без показаний скрыты как пустые разъёмы.
func Classify(list []bmc.Sensor, hiddenByUser map[string]bool, atx bool, spun map[string]bool) []Sensor {
	out := make([]Sensor, 0, len(list))
	for _, s := range list {
		u, ok := units[s.Unit]
		if !ok {
			u.kind, u.unit = KindOther, s.Unit
		}
		note := emptyNote(s.Name, s.Value)
		if note == "" {
			note = fanNote(s, spun)
		}
		if note == "" && atx {
			note = atxNote(s.Name, s.Value)
		}
		hidden := note != ""
		if h, ok := hiddenByUser[s.Name]; ok {
			hidden = h
			if h && note == "" {
				note = "скрыт вручную"
			}
		}
		st := ipmiStatus(s.Status)
		if s.Value == nil {
			st = StatusOff
		}
		if s.Unit == "RPM" && s.Value != nil && *s.Value == 0 && !hidden && note == "" {
			note = "вентилятор встал; если его сняли, скройте датчик"
		}
		if hidden {
			st = StatusOff
		}
		out = append(out, Sensor{Name: s.Name, Kind: u.kind, Value: s.Value, Unit: u.unit,
			Status: st, Hidden: hidden, Note: note, Thresholds: s.Thresholds})
	}
	return out
}
