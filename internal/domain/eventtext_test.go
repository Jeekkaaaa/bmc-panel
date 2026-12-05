package domain

import "testing"

func TestThresholdText(t *testing.T) {
	cases := []struct {
		msg      string
		asserted bool
		want     string
	}{
		{"Lower Critical going low (Reading 0 < Threshold 85.40 Volts)", true, "Ниже аварийного порога: 0 при пороге 85,40 В"},
		{"Lower Critical going low (Reading 0 < Threshold 492 RPM)", true, "Ниже аварийного порога: 0 при пороге 492 об/мин"},
		{"Upper Non-critical going high (Reading 81 > Threshold 80 degrees C)", true, "Выше предупредительного порога: 81 при пороге 80 °C"},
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
