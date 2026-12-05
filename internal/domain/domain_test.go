package domain

import (
	"testing"
	"time"

	"bmc-panel/internal/bmc"
)

func fp(v float64) *float64 { return &v }

func TestClassifyHidesATX(t *testing.T) {
	s := Classify([]bmc.Sensor{
		{Name: "System Fan1", Value: fp(0), Unit: "RPM", Status: "cr"},
		{Name: "System Fan2", Value: fp(2050), Unit: "RPM", Status: "ok"},
		{Name: "PSU2_VIN", Value: fp(0), Unit: "Volts", Status: "nr"},
		{Name: "CPU2 DIMM B0", Value: fp(0), Unit: "degrees C", Status: "ok"},
		{Name: "CPU1 Temp", Value: fp(95), Unit: "degrees C", Status: "nc"},
	}, map[string]bool{"System Fan2": true}, true, map[string]bool{"System Fan2": true})
	if !s[0].Hidden || s[0].Status != StatusOff || s[0].Note != "разъём пустой" {
		t.Fatalf("Fan1: %+v", s[0])
	}
	if !s[1].Hidden || s[1].Note != "скрыт вручную" {
		t.Fatalf("Fan2 скрыт вручную: %+v", s[1])
	}
	if !s[2].Hidden || !s[3].Hidden {
		t.Fatal("PSU2 и пустой слот должны быть скрыты")
	}
	if s[4].Status != StatusWarn || s[4].Unit != "°C" || s[4].Kind != KindTemp {
		t.Fatalf("CPU1: %+v", s[4])
	}
	// Другая плата: PSU — настоящий датчик, пустой слот памяти скрыт всё равно.
	o := Classify([]bmc.Sensor{
		{Name: "PSU2_VIN", Value: fp(0), Unit: "Volts", Status: "nr"},
		{Name: "CPU2 DIMM B0", Value: fp(0), Unit: "degrees C", Status: "ok"},
	}, nil, false, nil)
	if o[0].Hidden || o[0].Status != StatusCrit || !o[1].Hidden {
		t.Fatalf("без ATX: %+v", o)
	}
}

func TestClassifyFansByBehaviour(t *testing.T) {
	list := []bmc.Sensor{
		{Name: "System Fan1", Value: fp(1148), Unit: "RPM", Status: "ok"}, // крутится: показан всегда
		{Name: "System Fan3", Value: fp(0), Unit: "RPM", Status: "cr"},    // встал, а недавно крутился
		{Name: "System Fan4", Unit: "RPM", Status: "na"},                  // показаний нет
		{Name: "CPU Fan1", Value: fp(0), Unit: "RPM", Status: "cr"},       // ни разу не крутился
	}
	spun := map[string]bool{"System Fan1": true, "System Fan3": true}
	s := Classify(list, nil, true, spun)
	if s[0].Hidden || s[0].Status != StatusOK {
		t.Fatalf("Fan1: %+v", s[0])
	}
	if s[1].Hidden || s[1].Status != StatusCrit || s[1].Note == "" {
		t.Fatalf("Fan3 встал: %+v", s[1])
	}
	if !s[2].Hidden || s[2].Note != "вентилятора нет" {
		t.Fatalf("Fan4: %+v", s[2])
	}
	if !s[3].Hidden || s[3].Note != "разъём пустой" {
		t.Fatalf("CPU Fan1: %+v", s[3])
	}
	// Показанный вручную пустой разъём не скрывается.
	if m := Classify(list, map[string]bool{"CPU Fan1": false}, true, spun); m[3].Hidden {
		t.Fatalf("показан вручную: %+v", m[3])
	}
	empty := EmptyFans(list, spun)
	if len(empty) != 2 || !empty["CPU Fan1"] || !empty["System Fan4"] {
		t.Fatalf("пустые разъёмы: %v", empty)
	}
	ev := ClassifyEvents([]bmc.Event{
		{ID: 1, Sensor: "Fan CPU Fan1", Message: "Lower Critical going low", Asserted: true},
		{ID: 2, Sensor: "Fan System Fan3", Message: "Lower Critical going low", Asserted: true},
	}, true, empty)
	if ev[0].Severity != StatusCrit || ev[0].Known || !ev[1].Known || ev[1].Severity != SeverityInfo {
		t.Fatalf("события вентиляторов: %+v", ev)
	}
}

func TestSummaryIgnoresHidden(t *testing.T) {
	sensors := Classify([]bmc.Sensor{
		{Name: "System Fan1", Value: fp(0), Unit: "RPM", Status: "cr"},
		{Name: "System Fan2", Value: fp(2050), Unit: "RPM", Status: "ok"},
	}, nil, true, map[string]bool{"System Fan2": true})
	h := Summary(bmc.Chassis{PowerOn: true, FanFault: true}, sensors, bmc.Inventory{}, true)
	for _, x := range h {
		if x.Key == "cooling" && x.Status != StatusOK {
			t.Fatalf("охлаждение: %+v", x)
		}
	}
	if Overall(h) != StatusOK {
		t.Fatalf("итог %s", Overall(h))
	}
	off := Summary(bmc.Chassis{PowerOn: false}, sensors, bmc.Inventory{}, true)
	if off[0].Status != StatusOff {
		t.Fatalf("выключен: %+v", off[0])
	}
}

func TestEvents(t *testing.T) {
	t1 := time.Date(2026, 12, 4, 9, 59, 0, 0, time.UTC)
	// Порядок BMC: от старых к новым; у записи 3 часы были сбиты (2029 год).
	ev := ClassifyEvents([]bmc.Event{
		{ID: 1, Sensor: "System Event #0xff", Message: "Timestamp Clock Sync", Asserted: true},
		{ID: 5, Time: t1.Add(-3 * time.Hour), Sensor: "Power Unit SYS PWR Status", Message: "Power off/down", Asserted: false},
		{ID: 4, Time: t1.Add(-2 * time.Hour), Sensor: "Temperature CPU1 Temp", Message: "Upper Critical going high", Asserted: true},
		{ID: 3, Time: t1.AddDate(3, 0, 0), Sensor: "Voltage PSU2_VIN", Message: "Lower Critical going low", Asserted: true},
		{ID: 2, Time: t1, Sensor: "System Firmware Progress System Firmwares", Message: "Unrecoverable video controller failure", Asserted: true},
	}, true, nil)
	if ev[0].ID != 2 || !ev[0].Known || ev[len(ev)-1].ID != 1 {
		t.Fatalf("порядок или known: %+v", ev)
	}
	if ev[1].Severity != SeverityInfo || !ev[1].Known {
		t.Fatalf("PSU2 должна быть известной: %+v", ev[1])
	}
	if ev[2].Severity != StatusCrit || ev[2].Sensor != "CPU1 Temp" {
		t.Fatalf("CPU1: %+v", ev[2])
	}
	if ev[3].Message != "Питание включено" || ev[3].Severity != StatusOK {
		t.Fatalf("питание: %+v", ev[3])
	}
	other := ClassifyEvents([]bmc.Event{{ID: 3, Sensor: "Voltage PSU2_VIN", Message: "Lower Critical going low", Asserted: true}}, false, nil)
	if other[0].Known || other[0].Severity != StatusCrit {
		t.Fatalf("без ATX запись PSU2 настоящая: %+v", other[0])
	}
}

func TestPowerConfirm(t *testing.T) {
	if CheckPowerConfirm(bmc.PowerOff, "yes", "RD450x") == nil || CheckPowerConfirm(bmc.PowerOff, " rd450x ", "RD450x") != nil {
		t.Fatal("снятие питания")
	}
	if CheckPowerConfirm(bmc.PowerSoft, "", "RD450x") == nil || CheckPowerConfirm(bmc.PowerSoft, "yes", "RD450x") != nil {
		t.Fatal("выключение через ОС")
	}
}
