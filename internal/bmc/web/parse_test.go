package web

import (
	"os"
	"testing"
)

func recs(t *testing.T, name string) []map[string]any {
	t.Helper()
	b, err := os.ReadFile("testdata/" + name + ".txt")
	if err != nil {
		t.Fatal(err)
	}
	r, err := parseRecords(string(b))
	if err != nil {
		t.Fatal(err)
	}
	return r
}

func TestInventory(t *testing.T) {
	cpus := parseCPUs(recs(t, "getallcpuinfo"))
	if len(cpus) != 2 || cpus[0].Model != "Xeon E5-2698 v4" || cpus[1].MHz != 2200 {
		t.Fatalf("процессоры: %+v", cpus)
	}
	d := parseDIMMs(recs(t, "getalldimminfo"))
	if len(d) != 16 || d[7].Slot != "CPU1 D1" || d[7].Present || !d[8].Present || d[8].Slot != "CPU2 A0" || d[3].Vendor != "Micron" {
		t.Fatalf("память: %+v", d)
	}
	disks := parseDisks(recs(t, "getallhddinfo"))
	if disks[2].Bay != 3 || !disks[2].Present || disks[2].Serial != "Z1D5NVPP" || disks[0].Present {
		t.Fatalf("диски: %+v", disks[:4])
	}
	p := parsePCIe(recs(t, "getallpcieinfo"))
	if !p[2].Present || p[2].VendorID != 0x2646 || p[5].DeviceID != 0x1c03 {
		t.Fatalf("PCIe: %+v", p)
	}
	v, b := parseFirmware(recs(t, "getfwinfo"))
	if v != "2.36" || b != "Nov 27 2018 15:42:02 CST" {
		t.Fatalf("прошивка %q %q", v, b)
	}
}

func TestServices(t *testing.T) {
	s := parseServices(recs(t, "getallservicescfg"))
	if len(s) != 7 || s[0].Name != "web" || s[0].SecPort != 443 || s[2].Timeout != -1 || s[5].NSPort != -1 || s[6].Enabled {
		t.Fatalf("службы: %+v", s)
	}
}

func TestQuotes(t *testing.T) {
	r, err := parseRecords(`X = { Y : [ { 'A' : 'it\'s "ok"', 'B' : 2 }, {} ], HAPI_STATUS:0 };`)
	if err != nil || r[0]["A"] != `it's "ok"` {
		t.Fatalf("%v %v", r, err)
	}
	if _, err := parseRecords(`X = { Y : [ {} ], HAPI_STATUS:5 };`); err == nil {
		t.Fatal("ждали ошибку HAPI_STATUS")
	}
}
