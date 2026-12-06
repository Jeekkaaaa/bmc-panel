package domain

import (
	"fmt"
	"math"
	"regexp"
	"strconv"
	"strings"
)

// thresholdRe — запись о пороге датчика в журнале BMC, например
// «Lower Critical going low (Reading 0 < Threshold 85.40 Volts)».
var thresholdRe = regexp.MustCompile(`^(Lower|Upper) (Non-critical|Critical|Non-recoverable) going (?:low|high)(?:\s*\(Reading ([-\d.]+) [<>] Threshold ([-\d.]+) ?([^)]*)\))?$`)

// Уровень порога в трёх падежах: «ниже предупредительного порога», «на предупредительном пороге»,
// «предупредительный порог 820».
var levelText = map[string]string{"Non-critical": "предупредительного", "Critical": "аварийного", "Non-recoverable": "предельного"}
var levelAt = map[string]string{"Non-critical": "предупредительном", "Critical": "аварийном", "Non-recoverable": "предельном"}
var levelName = map[string]string{"Non-critical": "предупредительный", "Critical": "аварийный", "Non-recoverable": "предельный"}

var unitText = map[string]string{"Volts": "В", "RPM": "об/мин", "degrees C": "°C", "Watts": "Вт", "Amps": "А", "CFM": "CFM", "percent": "%"}

// thresholdKind — какой порог задела запись («Lower Non-critical»); пусто — запись не о пороге.
// По нему журнал склеивает частые «тревога — снова в норме» одного датчика.
func thresholdKind(msg string) string {
	m := thresholdRe.FindStringSubmatch(strings.TrimSpace(msg))
	if m == nil {
		return ""
	}
	return m[1] + " " + m[2]
}

// thresholdText переводит запись о пороге; не похожую на неё — возвращает как есть.
// В записи BMC «Reading» — показание в момент записи: у тревоги — когда порог задет
// (AMI срабатывает и при равенстве порогу), у возврата в норму — уже нормальное значение.
func thresholdText(msg string, asserted bool) string {
	m := thresholdRe.FindStringSubmatch(strings.TrimSpace(msg))
	if m == nil {
		return msg
	}
	// Целые фразы-форматы: так их переводит internal/platform/i18n.
	upper := m[1] == "Upper"
	if m[3] == "" {
		switch {
		case upper && asserted:
			return fmt.Sprintf("Выше %s порога", levelText[m[2]])
		case upper:
			return fmt.Sprintf("Снова в норме: было выше %s порога", levelText[m[2]])
		case asserted:
			return fmt.Sprintf("Ниже %s порога", levelText[m[2]])
		default:
			return fmt.Sprintf("Снова в норме: было ниже %s порога", levelText[m[2]])
		}
	}
	reading, limit := decimal(m[3]), decimal(m[4])
	unit := unitText[m[5]]
	if unit == "" {
		unit = m[5]
	}
	// Единица — отдельной подстановкой: переводчик сервера переводит каждую подстановку целиком.
	if unit == "" {
		switch {
		case !asserted:
			return fmt.Sprintf("Снова в норме: %s, %s порог %s", reading, levelName[m[2]], limit)
		case equal(m[3], m[4]):
			return fmt.Sprintf("На %s пороге: %s", levelAt[m[2]], reading)
		case upper:
			return fmt.Sprintf("Выше %s порога: %s, порог %s", levelText[m[2]], reading, limit)
		default:
			return fmt.Sprintf("Ниже %s порога: %s, порог %s", levelText[m[2]], reading, limit)
		}
	}
	switch {
	case !asserted:
		return fmt.Sprintf("Снова в норме: %s %s, %s порог %s", reading, unit, levelName[m[2]], limit)
	case equal(m[3], m[4]):
		return fmt.Sprintf("На %s пороге: %s %s", levelAt[m[2]], reading, unit)
	case upper:
		return fmt.Sprintf("Выше %s порога: %s %s, порог %s", levelText[m[2]], reading, unit, limit)
	default:
		return fmt.Sprintf("Ниже %s порога: %s %s, порог %s", levelText[m[2]], reading, unit, limit)
	}
}

func equal(a, b string) bool {
	x, err1 := strconv.ParseFloat(a, 64)
	y, err2 := strconv.ParseFloat(b, 64)
	return err1 == nil && err2 == nil && math.Abs(x-y) < 1e-9
}

func decimal(s string) string { return strings.Replace(s, ".", ",", 1) }
