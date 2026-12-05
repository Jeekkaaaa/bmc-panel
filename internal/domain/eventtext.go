package domain

import (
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
	side := "Ниже"
	if m[1] == "Upper" {
		side = "Выше"
	}
	text := side + " " + levelText[m[2]] + " порога"
	if !asserted {
		text = "Снова в норме: было " + strings.ToLower(side[:2]) + side[2:] + " " + levelText[m[2]] + " порога"
	}
	if m[3] != "" {
		unit := unitText[m[5]]
		if unit == "" {
			unit = m[5]
		}
		text += ": " + decimal(m[3]) + " при пороге " + decimal(m[4])
		if unit != "" {
			text += " " + unit
		}
	}
	return text
}

func decimal(s string) string { return strings.Replace(s, ".", ",", 1) }
