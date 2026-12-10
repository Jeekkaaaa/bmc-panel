import { describe, expect, it } from "vitest";
import type { Sensor, Thresholds } from "@/shared/api/types";
import { closest, commonFanLimit, tempGroup, thresholdsText } from "./sensorView";

const none: Thresholds = { lnr: null, lc: null, lnc: null, unc: null, uc: null, unr: null };
const s = (name: string, value: number, th = none): Sensor => ({ name, kind: "temp", value, unit: "°C", status: "ok", hidden: false, note: "", thresholds: th });

describe("tempGroup", () => {
  it("по именам RD450x", () => {
    expect(tempGroup("CPU1 Temp")).toBe("cpu");
    expect(tempGroup("CPU2 VR Temp")).toBe("cpu");
    expect(tempGroup("CPU1 DIMM A0")).toBe("memory");
    expect(tempGroup("HDD Temp")).toBe("board");
    expect(tempGroup("PCH Temp")).toBe("board");
  });
});

describe("thresholdsText", () => {
  it("верхние: предупреждение / авария", () => {
    expect(thresholdsText({ ...none, unc: 60, uc: 65, unr: 68 })).toBe("60 / 65");
  });
  it("нижние и верхние: нормальный диапазон", () => {
    expect(thresholdsText({ ...none, lnc: 11, lc: 10.6, unc: 13, uc: 13.4 })).toBe("11 – 13");
  });
  it("порогов нет", () => {
    expect(thresholdsText(none)).toBeNull();
  });
});

describe("closest и commonFanLimit", () => {
  it("ближе всех к порогу — по запасу, а не по значению", () => {
    const r = closest([s("CPU1 Temp", 45, { ...none, unc: 103 }), s("HDD Temp", 49.5, { ...none, unc: 60 }), s("System Temp", 70)]);
    expect(r?.sensor.name).toBe("HDD Temp");
    expect(r?.margin).toBeCloseTo(10.5);
  });
  it("общий порог вентиляторов", () => {
    const f = (lc: number) => ({ ...s("Fan", 2000, { ...none, lnr: 328, lc }), kind: "fan" as const });
    expect(commonFanLimit([f(492), f(492)])).toBe(492);
    expect(commonFanLimit([f(492), f(500)])).toBeNull();
  });
});
