package web

import (
	"context"
	"fmt"

	"bmc-panel/internal/bmc"
)

var dimmSlots = []string{"A0", "A1", "B0", "B1", "C0", "C1", "D0", "D1"}

func parseCPUs(recs []map[string]any) []bmc.CPU {
	out := make([]bmc.CPU, 0, len(recs))
	for i, r := range recs {
		model := str(r, "CPU_family") + " " + str(r, "CPU_model")
		mhz := num(r, "CPU_freqency")
		out = append(out, bmc.CPU{Socket: i + 1, Present: mhz > 0, Model: trimSpaces(model), MHz: mhz})
	}
	return out
}

// parseDIMMs: записи идут по 8 на процессор, A0…D1.
func parseDIMMs(recs []map[string]any) []bmc.DIMM {
	out := make([]bmc.DIMM, 0, len(recs))
	for i, r := range recs {
		size := num(r, "DIMM_size")
		out = append(out, bmc.DIMM{
			Slot:    fmt.Sprintf("CPU%d %s", i/8+1, dimmSlots[i%8]),
			Present: size > 0, SizeGB: size, Vendor: str(r, "DIMM_vendor"), MHz: num(r, "DIMM_freqency"),
		})
	}
	return out
}

func parseDisks(recs []map[string]any) []bmc.Disk {
	out := make([]bmc.Disk, 0, len(recs))
	for i, r := range recs {
		out = append(out, bmc.Disk{
			Bay: i + 1, Present: num(r, "HDD_enable") == 1,
			Vendor: str(r, "HDD_vendor"), Model: str(r, "HDD_model"), Serial: str(r, "HDD_serial"),
		})
	}
	return out
}

func parsePCIe(recs []map[string]any) []bmc.PCIe {
	out := make([]bmc.PCIe, 0, len(recs))
	for i, r := range recs {
		out = append(out, bmc.PCIe{
			Slot: i + 1, Present: num(r, "PCIE_enable") == 1,
			VendorID: num(r, "PECI_vendorid"), DeviceID: num(r, "PECI_productid"),
		})
	}
	return out
}

func parseFirmware(recs []map[string]any) (version, build string) {
	if len(recs) == 0 {
		return "", ""
	}
	r := recs[0]
	// Младшая часть версии в BCD: 54 = 0x36 → «2.36».
	return fmt.Sprintf("%d.%02x", num(r, "FirmwareRevision1"), num(r, "FirmwareRevision2")),
		str(r, "FirmwareBuildDate") + " " + str(r, "FirmwareBuildTime")
}

// Inventory собирает состав железа. Паспорт (модель, серийник) добавляет вызывающий из FRU.
func (c *Client) Inventory(ctx context.Context) (bmc.Inventory, error) {
	var inv bmc.Inventory
	calls := []struct {
		method string
		apply  func([]map[string]any)
	}{
		{"getfwinfo", func(r []map[string]any) { inv.Firmware, inv.FWBuild = parseFirmware(r) }},
		{"getallcpuinfo", func(r []map[string]any) { inv.CPUs = parseCPUs(r) }},
		{"getalldimminfo", func(r []map[string]any) { inv.DIMMs = parseDIMMs(r) }},
		{"getallhddinfo", func(r []map[string]any) { inv.Disks = parseDisks(r) }},
		{"getallpcieinfo", func(r []map[string]any) { inv.PCIe = parsePCIe(r) }},
	}
	for _, call := range calls {
		recs, err := c.Call(ctx, call.method, nil)
		if err != nil {
			return inv, err
		}
		call.apply(recs)
	}
	return inv, nil
}
