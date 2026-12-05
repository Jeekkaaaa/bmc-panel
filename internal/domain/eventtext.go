package domain

import (
	"fmt"
	"regexp"
	"strings"
)

// thresholdRe — запись о пороге датчика в журнале BMC, например
// «Lower Critical going low (Reading 0 < Threshold 85.40 Volts)».
var thresholdRe = regexp.MustCompile(`^(Lower|Upper) (Non-critical|Critical|Non-recoverable) going (?:low|high)(?:\s*\(Reading ([-\d.]+) [<>] Threshold ([-\d.]+) ?([^)]*)\))?$`)

var levelText = map[string]string{"Non-critical": "предупредительного", "Critical": "аварийного", "Non-recoverable": "предельного"}

var unitText = map[string]string{"Volts": "В", "RPM": "об/мин", "degrees C": "°C", "Watts": "Вт", "Amps": "А", "CFM": "CFM", "percent": "%"}

// thresholdText переводит запись о пороге; не похожую на неё — возвращает как есть.
func thresholdText(msg string, asserted bool) string {
	m := thresholdRe.FindStringSubmatch(strings.TrimSpace(msg))
	if m == nil {
		return msg
	}
	// Целые фразы-форматы: так их переводит internal/platform/i18n.
	level := levelText[m[2]]
	var text string
	switch {
	case m[1] == "Upper" && asserted:
		text = fmt.Sprintf("Выше %s порога", level)
	case m[1] == "Upper":
		text = fmt.Sprintf("Снова в норме: было выше %s порога", level)
	case asserted:
		text = fmt.Sprintf("Ниже %s порога", level)
	default:
		text = fmt.Sprintf("Снова в норме: было ниже %s порога", level)
	}
	if m[3] != "" {
		unit := unitText[m[5]]
		if unit == "" {
			unit = m[5]
		}
		if unit != "" {
			text += fmt.Sprintf(": %s при пороге %s %s", decimal(m[3]), decimal(m[4]), unit)
		} else {
			text += fmt.Sprintf(": %s при пороге %s", decimal(m[3]), decimal(m[4]))
		}
	}
	return text
}

func decimal(s string) string { return strings.Replace(s, ".", ",", 1) }
