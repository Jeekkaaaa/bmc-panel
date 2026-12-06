package domain

import (
	"strings"
	"time"

	"bmc-panel/internal/bmc"
)

// Event — запись журнала с оценкой панели.
type Event struct {
	ID       int        `json:"id"`
	Time     *time.Time `json:"time"`
	Sensor   string     `json:"sensor"`
	Message  string     `json:"message"`
	Original string     `json:"original"`
	Severity Status     `json:"severity"` // ok, info(off), warn, crit
	Known    bool       `json:"known"`
	Note     string     `json:"note"`
	// Asserted — запись о наступлении события (тревога), а не о его окончании.
	Asserted bool `json:"asserted"`
	// Threshold — какой порог задела запись («Lower Non-critical»), пусто — не о пороге.
	Threshold string `json:"threshold,omitempty"`
}

// SeverityInfo — сведение. В JSON уходит "info".
const SeverityInfo Status = "info"

type rule struct {
	sensor, message string // подстроки; пусто — любое
	asserted        *bool
	text            string
	sev             Status
	known           bool
	note            string
	atx             bool // только для сборки RD450x в корпусе ATX
}

func yes() *bool { b := true; return &b }
func no() *bool  { b := false; return &b }

// Правила проверяются по порядку, срабатывает первое.
var rules = []rule{
	{atx: true, sensor: "PSU1", text: "", sev: SeverityInfo, known: true, note: "Серверного блока питания нет, стоит ATX. Запись ложная."},
	{atx: true, sensor: "PSU2", text: "", sev: SeverityInfo, known: true, note: "Серверного блока питания нет, стоит ATX. Запись ложная."},
	{atx: true, sensor: "Power Supply", text: "", sev: SeverityInfo, known: true, note: "Серверного блока питания нет, стоит ATX. Запись ложная."},
	{atx: true, sensor: "Inlet Amb Temp", text: "", sev: SeverityInfo, known: true, note: "Датчика воздуха на входе нет."},
	{atx: true, message: "video controller failure", text: "Ошибка видеоконтроллера при загрузке", sev: SeverityInfo, known: true,
		note: "Бывает при каждом старте: BIOS ищет встроенное видео, а стоит GTX 1060. На работу не влияет."},
	{sensor: "SYS PWR Status", message: "Power off/down", asserted: yes(), text: "Питание выключено", sev: SeverityInfo},
	{sensor: "SYS PWR Status", message: "Power off/down", asserted: no(), text: "Питание включено", sev: StatusOK},
	{message: "Log area reset/cleared", text: "Журнал очищен", sev: SeverityInfo},
	{message: "Timestamp Clock Sync", text: "Часы BMC синхронизированы", sev: SeverityInfo},
	{message: "Drive Present", asserted: yes(), text: "Диск найден", sev: StatusOK},
	{message: "Drive Present", asserted: no(), text: "Диск извлечён", sev: StatusWarn},
	{sensor: "Chassis Intrusion", asserted: yes(), text: "Корпус открыт", sev: StatusWarn},
	{sensor: "Chassis Intrusion", asserted: no(), text: "Корпус закрыт", sev: StatusOK},
	{message: "Non-recoverable", asserted: yes(), sev: StatusCrit},
	{message: "Critical going", asserted: yes(), sev: StatusCrit},
	{message: "Non-critical going", asserted: yes(), sev: StatusWarn},
	{message: "going", asserted: no(), sev: StatusOK},
	{message: "Correctable ECC", sev: StatusWarn},
	{message: "Uncorrectable", sev: StatusCrit},
	{message: "IERR", sev: StatusCrit},
	{message: "Thermal Trip", sev: StatusCrit},
}

func match(r rule, e bmc.Event) bool {
	if r.sensor != "" && !strings.Contains(e.Sensor, r.sensor) {
		return false
	}
	if r.message != "" && !strings.Contains(e.Message, r.message) {
		return false
	}
	return r.asserted == nil || *r.asserted == e.Asserted
}

// shortSensor убирает из имени тип датчика: «Power Unit SYS PWR Status» → «SYS PWR Status».
func shortSensor(s string) string {
	for _, p := range []string{"Power Unit ", "Temperature ", "Fan ", "Voltage ", "Current ", "System Firmware Progress ",
		"Drive Slot / Bay ", "Physical Security ", "Event Logging Disabled ", "Processor ", "Memory ", "Power Supply ", "Watchdog 2 "} {
		if strings.HasPrefix(s, p) {
			return strings.TrimPrefix(s, p)
		}
	}
	return s
}

// ClassifyEvents оценивает записи и отдаёт их от новых к старым.
// emptyFans — вентиляторы на пустых разъёмах (EmptyFans): их записи ложные.
func ClassifyEvents(list []bmc.Event, atx bool, emptyFans map[string]bool) []Event {
	out := make([]Event, 0, len(list))
	for _, e := range list {
		ev := Event{ID: e.ID, Sensor: shortSensor(e.Sensor), Message: e.Message, Original: e.Raw, Severity: SeverityInfo,
			Asserted: e.Asserted, Threshold: thresholdKind(e.Message)}
		if !e.Time.IsZero() {
			t := e.Time
			ev.Time = &t
		}
		for _, r := range rules {
			if (!r.atx || atx) && match(r, e) {
				ev.Severity, ev.Known, ev.Note = r.sev, r.known, r.note
				if r.text != "" {
					ev.Message = r.text
				}
				break
			}
		}
		if emptyFans[ev.Sensor] {
			ev.Severity, ev.Known = SeverityInfo, true
			ev.Note = "Вентилятор на этом разъёме ни разу не крутился за время хранения истории: разъём пустой. Запись ложная."
		}
		if ev.Message == e.Message {
			ev.Message = thresholdText(e.Message, e.Asserted)
		}
		out = append(out, ev)
	}
	// BMC хранит записи по порядку поступления. Сортировать по времени нельзя:
	// при сбитых часах BMC ставит даты вроде 2029 года, и старые записи всплыли бы наверх.
	for l, r := 0, len(out)-1; l < r; l, r = l+1, r-1 {
		out[l], out[r] = out[r], out[l]
	}
	return out
}
