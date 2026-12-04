import { describe, expect, it } from "vitest";
import type { LanConfig } from "@/shared/api/types";
import { isOpen, lanText, leftText } from "./lanChange";

const lan = (p: Partial<LanConfig>): LanConfig => ({ channel: 4, source: "static", ip: "192.0.2.50", mask: "255.255.255.0", gateway: "", mac: "", vlan: 0, ...p });

describe("смена сети", () => {
  it("остаток времени", () => {
    const now = Date.parse("2026-12-04T18:00:00Z");
    expect(leftText("2026-12-04T18:01:05Z", now)).toBe("1:05");
    expect(leftText("2026-12-04T17:59:00Z", now)).toBe("0:00");
  });
  it("идёт ли смена", () => {
    expect(isOpen(null)).toBe(false);
    expect(isOpen({ state: "waiting" } as never)).toBe(true);
    expect(isOpen({ state: "reverted" } as never)).toBe(false);
  });
  it("описание настроек", () => {
    expect(lanText(lan({ source: "dhcp" }))).toBe("DHCP");
    expect(lanText(lan({ vlan: 401 }))).toBe("192.0.2.50 / 255.255.255.0, VLAN 401");
  });
});
