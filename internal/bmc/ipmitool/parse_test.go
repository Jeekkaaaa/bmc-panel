package ipmitool

import (
	"os"
	"testing"

	"bmc-panel/internal/bmc"
)

func sample(t *testing.T, name string) string {
	t.Helper()
	b, err := os.ReadFile("testdata/" + name)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

func TestParseChassis(t *testing.T) {
	c := parseChassis(sample(t, "chassis_status.txt"))
	if !c.PowerOn || c.Policy != "always-on" || !c.FanFault || c.Intrusion || c.LastEvent != "command" {
		t.Fatalf("неверно: %+v", c)
	}
	if h := parsePOH(sample(t, "chassis_poh.txt")); h != 2363*24+4 {
		t.Fatalf("наработка %d", h)
	}
}

func TestParseSensors(t *testing.T) {
	list := parseSensors(sample(t, "sensor.txt"))
	byName := map[string]bmc.Sensor{}
	for _, s := range list {
		byName[s.Name] = s
		if s.Unit == "discrete" {
			t.Fatalf("дискретный датчик попал в список: %s", s.Name)
		}
	}
	cpu := byName["CPU1 Temp"]
	if cpu.Value == nil || *cpu.Value != 41 || cpu.Thresholds.UC == nil || *cpu.Thresholds.UC != 110 || cpu.Thresholds.LC != nil {
		t.Fatalf("CPU1 Temp: %+v", cpu)
	}
	if in := byName["Inlet Amb Temp"]; in.Value != nil || in.Status != "na" {
		t.Fatalf("Inlet без показаний: %+v", in)
	}
	if f := byName["System Fan1"]; f.Status != "cr" {
		t.Fatalf("Fan1: %+v", f)
	}
}

func TestParseSEL(t *testing.T) {
	list := parseSEL(sample(t, "sel_elist.txt"))
	if len(list) != 39 {
		t.Fatalf("записей %d, ждали 39", len(list))
	}
	var found bool
	for _, e := range list {
		if e.ID == 1 && (!e.Time.IsZero() || e.Message != "Timestamp Clock Sync") {
			t.Fatalf("Pre-Init: %+v", e)
		}
		if e.ID == 0xa {
			found = true
			if e.Sensor != "Power Unit SYS PWR Status" || e.Message != "Power off/down" || !e.Asserted || e.Time.Year() != 2026 {
				t.Fatalf("запись a: %+v", e)
			}
		}
	}
	if !found {
		t.Fatal("нет записи с id 0xa")
	}
	info := parseSELInfo(sample(t, "sel_info.txt"))
	if info.Entries != 39 || info.Capacity != 3640 {
		t.Fatalf("sel info: %+v", info)
	}
}

func TestParseBoot(t *testing.T) {
	b := parseBoot(sample(t, "chassis_bootparam_get_5.txt"))
	if b.Device != bmc.BootNone || b.Persistent || b.UEFI {
		t.Fatalf("загрузка: %+v", b)
	}
	args, _ := bootArgs(bmc.BootConfig{Device: bmc.BootPXE, Persistent: true, UEFI: true})
	if got := args[len(args)-1]; got != "options=persistent,efiboot" {
		t.Fatalf("параметры %v", args)
	}
	if _, err := bootArgs(bmc.BootConfig{Device: "floppy"}); err == nil {
		t.Fatal("ждали ошибку")
	}
}

func TestParseLan(t *testing.T) {
	l := parseLan(sample(t, "lan_print_4.txt"), 4)
	if l.Source != "dhcp" || l.IP != "192.0.2.107" || l.MAC != "00:00:5E:00:53:01" || l.Gateway != "192.0.2.1" || l.VLAN != 0 {
		t.Fatalf("сеть: %+v", l)
	}
	if _, _, err := lanCommands(4, bmc.LanConfig{Source: "static", IP: "192.0.2.999", Mask: "255.255.255.0"}); err == nil {
		t.Fatal("ждали ошибку адреса")
	}
	cmds, breaks, err := lanCommands(4, bmc.LanConfig{Source: "static", IP: "192.0.2.50", Mask: "255.255.255.0", Gateway: "192.0.2.1", VLAN: 401})
	if err != nil || len(cmds) != 5 || breaks != 3 {
		t.Fatalf("команды %v %d %v", cmds, breaks, err)
	}
	// адрес меняется последним: после него BMC на старом адресе уже не ответит
	if last := cmds[len(cmds)-1]; last[3] != "ipaddr" || last[4] != "192.0.2.50" {
		t.Fatalf("последняя команда %v", last)
	}
	if cmds, breaks, _ := lanCommands(4, bmc.LanConfig{Source: "dhcp"}); breaks != 0 || cmds[len(cmds)-1][4] != "dhcp" {
		t.Fatalf("dhcp: %v %d", cmds, breaks)
	}
}

func TestParseUsers(t *testing.T) {
	u := parseAccess(sample(t, "channel_getaccess_1.txt"))
	if len(u) != 10 || u[1].Name != "bmcadmin" || !u[1].Enabled || u[1].Privilege != "administrator" || u[0].Name != "" || u[0].Enabled || u[2].Enabled {
		t.Fatalf("пользователи: %+v", u)
	}
	if ts, err := parseClock(sample(t, "sel_time_get.txt")); err != nil || ts.Year() != 2026 {
		t.Fatalf("часы: %v %v", ts, err)
	}
	name := "bad name!"
	if _, err := userCommands(3, bmc.UserChange{Name: &name}, []int{1, 4}); err == nil {
		t.Fatal("ждали ошибку имени")
	}
	priv := "operator"
	cmds, _ := userCommands(3, bmc.UserChange{Privilege: &priv}, []int{1, 4})
	if len(cmds) != 2 || cmds[1][4] != "4" {
		t.Fatalf("права: %v", cmds)
	}
}

func TestParseFRU(t *testing.T) {
	f := parseFRU(sample(t, "fru_print.txt"))
	if f.Serial != "AB12CD34" || f.Product != "RD450X" || f.Version != "70T50022CN" {
		t.Fatalf("FRU: %+v", f)
	}
}
