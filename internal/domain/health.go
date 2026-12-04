package domain

import (
	"fmt"
	"strings"

	"bmc-panel/internal/bmc"
)

// Health — строка сетки «Состояние подсистем».
type Health struct {
	Key    string `json:"key"`
	Title  string `json:"title"`
	Status Status `json:"status"`
	Text   string `json:"text"`
}

func group(sensors []Sensor, pick func(Sensor) bool) (worst Status, n int, maxVal float64, bad []string) {
	worst = StatusOff
	for _, s := range sensors {
		if s.Hidden || !pick(s) {
			continue
		}
		n++
		worst = Worst(worst, s.Status)
		if s.Value != nil && *s.Value > maxVal {
			maxVal = *s.Value
		}
		if s.Status == StatusWarn || s.Status == StatusCrit {
			bad = append(bad, s.Name)
		}
	}
	return
}

func describe(ok string, bad []string) string {
	if len(bad) > 0 {
		return "отклонение: " + strings.Join(bad, ", ")
	}
	return ok
}

// Summary собирает сводку. inv может быть пустым, если состав ещё не прочитан.
func Summary(ch bmc.Chassis, sensors []Sensor, inv bmc.Inventory, atx bool) []Health {
	var h []Health

	cpus := 0
	for _, c := range inv.CPUs {
		if c.Present {
			cpus++
		}
	}
	st, _, _, bad := group(sensors, func(s Sensor) bool {
		return strings.HasPrefix(s.Name, "CPU") && s.Kind == KindTemp && !strings.Contains(s.Name, "DIMM")
	})
	h = append(h, Health{"cpu", "Процессоры", st, describe(fmt.Sprintf("%d исправны", cpus), bad)})

	dimms, gb := 0, 0
	for _, d := range inv.DIMMs {
		if d.Present {
			dimms++
			gb += d.SizeGB
		}
	}
	st, _, _, bad = group(sensors, func(s Sensor) bool { return strings.Contains(s.Name, "DIMM") && s.Kind == KindTemp })
	h = append(h, Health{"memory", "Память", st, describe(fmt.Sprintf("%d модулей, %d ГБ", dimms, gb), bad)})

	st, n, _, bad := group(sensors, func(s Sensor) bool { return s.Kind == KindFan })
	h = append(h, Health{"cooling", "Охлаждение", st, describe(fmt.Sprintf("%d вентилятора в работе", n), bad)})

	st, _, mx, bad := group(sensors, func(s Sensor) bool { return s.Kind == KindTemp })
	h = append(h, Health{"temps", "Температуры", st, describe(fmt.Sprintf("макс. %.0f °C", mx), bad)})

	st, _, _, bad = group(sensors, func(s Sensor) bool { return s.Kind == KindVolt })
	h = append(h, Health{"voltages", "Напряжения", st, describe("в норме", bad)})

	disks := 0
	for _, d := range inv.Disks {
		if d.Present {
			disks++
		}
	}
	dst := StatusOK
	dtext := fmt.Sprintf("%d найдено", disks)
	if ch.DriveFault {
		dst, dtext = StatusCrit, "BMC сообщает о сбое диска"
	}
	h = append(h, Health{"disks", "Диски", dst, dtext})

	pst, ptext := StatusOK, "сбоев нет"
	if atx {
		pst, ptext = StatusOff, "ATX, не отслеживается"
	}
	if ch.PowerFault {
		pst, ptext = StatusCrit, "сбой питания"
	}
	h = append(h, Health{"psu", "Блок питания", pst, ptext})

	cst, ctext := StatusOK, "закрыт"
	if ch.Intrusion {
		cst, ctext = StatusWarn, "корпус открыт"
	}
	h = append(h, Health{"chassis", "Корпус", cst, ctext})

	if !ch.PowerOn {
		for i := range h {
			if h[i].Key != "chassis" && h[i].Key != "psu" {
				h[i].Status, h[i].Text = StatusOff, "сервер выключен"
			}
		}
	}
	return h
}

// Overall — общее состояние для шапки.
func Overall(h []Health) Status {
	w := StatusOK
	for _, x := range h {
		w = Worst(w, x.Status)
	}
	return w
}
