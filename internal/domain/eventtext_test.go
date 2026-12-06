package domain

import "testing"

func TestThresholdText(t *testing.T) {
	cases := []struct {
		msg      string
		asserted bool
		want     string
	}{
		{"Lower Critical going low (Reading 0 < Threshold 85.40 Volts)", true, "Ниже аварийного порога: 0 В, порог 85,40"},
		{"Lower Critical going low (Reading 0 < Threshold 492 RPM)", true, "Ниже аварийного порога: 0 об/мин, порог 492"},
		{"Upper Non-critical going high (Reading 81 > Threshold 80 degrees C)", true, "Выше предупредительного порога: 81 °C, порог 80"},
		{"Lower Non-critical going low (Reading 820 < Threshold 820 RPM)", true, "На предупредительном пороге: 820 об/мин"},
		{"Lower Non-critical going low (Reading 4.80 < Threshold 4.80 Volts)", true, "На предупредительном пороге: 4,80 В"},
		{"Lower Non-critical going low (Reading 984 > Threshold 820 RPM)", false, "Снова в норме: 984 об/мин, предупредительный порог 820"},
		{"Upper Critical going high (Reading 70 < Threshold 90 unknown)", false, "Снова в норме: 70 unknown, аварийный порог 90"},
		{"Upper Critical going high", true, "Выше аварийного порога"},
		{"Upper Non-recoverable going high", false, "Снова в норме: было выше предельного порога"},
		{"Correctable ECC", true, "Correctable ECC"},
	}
	for _, c := range cases {
		if got := thresholdText(c.msg, c.asserted); got != c.want {
			t.Errorf("%q: %q, ждали %q", c.msg, got, c.want)
		}
	}
}
