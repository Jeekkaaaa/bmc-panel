package fake

import (
	"time"

	"bmc-panel/internal/bmc"
)

func f(v float64) *float64 { return &v }

func defaultUsers() []bmc.User {
	u := []bmc.User{
		{ID: 1, Name: "", Enabled: false, Privilege: "administrator", IPMI: true},
		{ID: 2, Name: "bmcadmin", Enabled: true, Privilege: "administrator", IPMI: true},
	}
	for i := 3; i <= 10; i++ {
		u = append(u, bmc.User{ID: i, Privilege: "no access"})
	}
	return u
}

func defaultServices() []bmc.Service {
	return []bmc.Service{
		{ID: 1, Name: "web", Enabled: true, Iface: "both", NSPort: 80, SecPort: 443, Timeout: 1800},
		{ID: 2, Name: "kvm", Enabled: true, Iface: "both", NSPort: 7578, SecPort: 7582, Timeout: 1800},
		{ID: 4, Name: "cd-media", Enabled: true, Iface: "both", NSPort: 5120, SecPort: 5124, Timeout: -1},
		{ID: 8, Name: "fd-media", Enabled: true, Iface: "both", NSPort: 5122, SecPort: 5126, Timeout: -1},
		{ID: 16, Name: "hd-media", Enabled: true, Iface: "both", NSPort: 5123, SecPort: 5127, Timeout: -1},
		{ID: 32, Name: "ssh", Enabled: true, Iface: "FFFFFFFFFFFFFFFF", NSPort: -1, SecPort: 22, Timeout: 600},
		{ID: 64, Name: "telnet", Enabled: false, Iface: "FFFFFFFFFFFFFFFF", NSPort: 23, SecPort: -1, Timeout: 600},
	}
}

func at(s string) time.Time {
	t, _ := time.Parse("2006-01-02 15:04:05", s)
	return t
}

func defaultEvents() []bmc.Event {
	return []bmc.Event{
		{ID: 1, Sensor: "System Event #0xff", Message: "Timestamp Clock Sync", Asserted: true},
		{ID: 0x700, Time: at("2026-12-03 00:14:09"), Sensor: "Event Logging Disabled SEL Sensor", Message: "Log area reset/cleared", Asserted: true},
		{ID: 0x704, Time: at("2026-12-03 00:56:40"), Sensor: "Fan System Fan1", Message: "Lower Critical going low (Reading 0 < Threshold 492 RPM)", Asserted: true},
		{ID: 0x705, Time: at("2026-12-03 00:56:40"), Sensor: "Voltage PSU2_VIN", Message: "Lower Critical going low (Reading 0 < Threshold 85.40 Volts)", Asserted: true},
		{ID: 0x706, Time: at("2026-12-03 00:56:55"), Sensor: "Drive Slot / Bay HDD3 Present", Message: "Drive Present", Asserted: true},
		{ID: 0x710, Time: at("2026-12-04 09:51:08"), Sensor: "Power Unit SYS PWR Status", Message: "Power off/down", Asserted: true},
		{ID: 0x711, Time: at("2026-12-04 09:58:01"), Sensor: "Power Unit SYS PWR Status", Message: "Power off/down", Asserted: false},
		{ID: 0x712, Time: at("2026-12-04 09:59:42"), Sensor: "System Firmware Progress System Firmwares", Message: "Unrecoverable video controller failure", Asserted: true},
		// Вентилятор у самого порога: BMC раз за разом пишет тревогу и возврат в норму.
		{ID: 0x720, Time: at("2026-12-05 03:24:51"), Sensor: "Fan System Fan2", Message: "Lower Non-critical going low (Reading 820 < Threshold 820 RPM)", Asserted: true},
		{ID: 0x721, Time: at("2026-12-05 03:26:07"), Sensor: "Fan System Fan2", Message: "Lower Non-critical going low (Reading 984 > Threshold 820 RPM)", Asserted: false},
		{ID: 0x722, Time: at("2026-12-05 03:29:35"), Sensor: "Fan System Fan2", Message: "Lower Non-critical going low (Reading 820 < Threshold 820 RPM)", Asserted: true},
		{ID: 0x723, Time: at("2026-12-05 03:30:38"), Sensor: "Fan System Fan2", Message: "Lower Non-critical going low (Reading 984 > Threshold 820 RPM)", Asserted: false},
		{ID: 0x724, Time: at("2026-12-05 03:36:33"), Sensor: "Fan System Fan2", Message: "Lower Non-critical going low (Reading 820 < Threshold 820 RPM)", Asserted: true},
		{ID: 0x725, Time: at("2026-12-05 03:37:01"), Sensor: "Fan System Fan2", Message: "Lower Non-critical going low (Reading 902 > Threshold 820 RPM)", Asserted: false},
		{ID: 0x726, Time: at("2026-12-05 03:41:52"), Sensor: "Fan System Fan2", Message: "Lower Non-critical going low (Reading 820 < Threshold 820 RPM)", Asserted: true},
		{ID: 0x727, Time: at("2026-12-05 03:42:21"), Sensor: "Fan System Fan2", Message: "Lower Non-critical going low (Reading 984 > Threshold 820 RPM)", Asserted: false},
		{ID: 0x728, Time: at("2026-12-05 03:45:44"), Sensor: "Fan System Fan2", Message: "Lower Non-critical going low (Reading 820 < Threshold 820 RPM)", Asserted: true},
	}
}

func inventory() bmc.Inventory {
	inv := bmc.Inventory{Product: "RD450X", Serial: "AB12CD34", Board: "Lenovo RD450X", Firmware: "2.36", FWBuild: "Nov 27 2018 15:42:02 CST",
		CPUs: []bmc.CPU{{Socket: 1, Present: true, Model: "Xeon E5-2698 v4", MHz: 2200}, {Socket: 2, Present: true, Model: "Xeon E5-2698 v4", MHz: 2200}}}
	slots := []string{"A0", "A1", "B0", "B1", "C0", "C1", "D0", "D1"}
	vendors := []string{"Hynix", "Hynix", "Hynix", "Micron", "Micron", "Micron", "Micron", ""}
	for i, s := range slots {
		inv.DIMMs = append(inv.DIMMs, bmc.DIMM{Slot: "CPU1 " + s, Present: s != "D1", SizeGB: map[bool]int{true: 16}[s != "D1"], Vendor: vendors[i], MHz: map[bool]int{true: 1867}[s != "D1"]})
	}
	for _, s := range slots {
		on := s == "A0"
		inv.DIMMs = append(inv.DIMMs, bmc.DIMM{Slot: "CPU2 " + s, Present: on, SizeGB: map[bool]int{true: 16}[on], Vendor: map[bool]string{true: "Hynix"}[on], MHz: map[bool]int{true: 1867}[on]})
	}
	disks := map[int]bmc.Disk{
		3: {Vendor: "Seagate", Model: "ST1000VX000-1CU162", Serial: "Z1D5NVPP"},
		4: {Vendor: "WD", Model: "WDC WD2002FAEX-00MJR", Serial: "WD-WCC1P0994097"},
		5: {Vendor: "MB2000EB", Model: "MB2000EBUCF", Serial: "YGGDSRXC"},
		6: {Vendor: "Seagate", Model: "ST8000AS0002-1NA17Z", Serial: "Z840KD69"},
	}
	for bay := 1; bay <= 14; bay++ {
		d, ok := disks[bay]
		d.Bay, d.Present = bay, ok
		inv.Disks = append(inv.Disks, d)
	}
	pcie := map[int][2]int{3: {0x2646, 0x5008}, 4: {0x8086, 0x0034}, 6: {0x10de, 0x1c03}}
	for slot := 1; slot <= 6; slot++ {
		p, ok := pcie[slot]
		inv.PCIe = append(inv.PCIe, bmc.PCIe{Slot: slot, Present: ok, VendorID: p[0], DeviceID: p[1]})
	}
	return inv
}
