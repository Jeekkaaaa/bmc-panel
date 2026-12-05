package i18n

import (
	"testing"
)

func TestTranslate(t *testing.T) {
	tr := build(map[string]string{
		"нет связи с BMC":     "no connection to the BMC",
		"порог %s выше %d":    "threshold %s is above %d",
		"неверный запрос":     "bad request",
		"Данные устарели.":    "Data is stale.",
		"датчик %q не найден": "sensor %q not found",
	})
	cases := map[string]string{
		"нет связи с BMC":                      "no connection to the BMC",
		"порог UC выше 100":                    "threshold UC is above 100",
		"неверный запрос: json: unknown field": "bad request: json: unknown field",
		"неверный запрос: нет связи с BMC":     "bad request: no connection to the BMC",
		"Данные устарели":                      "Data is stale",
		"датчик \"нет связи с BMC\" не найден": "sensor \"no connection to the BMC\" not found",
		"нет перевода":                         "нет перевода",
		"plain english":                        "plain english",
	}
	for in, want := range cases {
		if got := tr.translate(in, 0); got != want {
			t.Errorf("%q → %q, want %q", in, got, want)
		}
	}
}

func TestParse(t *testing.T) {
	if Parse("en") != EN || Parse("en-US,en;q=0.9") != EN || Parse("ru") != RU || Parse("") != RU {
		t.Fatal("Parse")
	}
}

func TestJSON(t *testing.T) {
	got := JSON(EN, map[string]any{"error": "нужно войти", "n": 1, "list": []string{"нет такого адреса", "x"}})
	m := got.(map[string]any)
	if m["error"] != "sign in required" || m["list"].([]any)[0] != "no such address" || m["n"].(float64) != 1 {
		t.Fatalf("%v", got)
	}
	if JSON(RU, "нужно войти") != "нужно войти" {
		t.Fatal("ru")
	}
}
