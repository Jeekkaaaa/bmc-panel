import { describe, expect, it } from "vitest";
import { buildScale, margin } from "./scale";

const none = { lnr: null, lc: null, lnc: null, unc: null, uc: null, unr: null };

describe("buildScale", () => {
  it("без порогов шкалы нет", () => {
    expect(buildScale(none, 40)).toBeNull();
  });
  it("температура: норма до верхнего предупреждения, дальше внимание и авария", () => {
    const s = buildScale({ ...none, unc: 100, uc: 110, unr: 115 }, 42);
    expect(s?.lo).toBe(0);
    expect(s?.zones.map((z) => z.kind)).toEqual(["ok", "warn", "crit"]);
    expect(s?.zones[1]).toMatchObject({ from: 100, to: 110 });
    expect(s?.ticks).toEqual([100, 110]);
  });
  it("вентилятор: авария ниже нижнего порога, место справа от значения", () => {
    const s = buildScale({ ...none, lnr: 300, lc: 492 }, 2000);
    expect(s?.zones[0]).toMatchObject({ kind: "crit", to: 492 });
    expect(s?.hi).toBeGreaterThan(2000 * 1.2);
  });
});

describe("margin", () => {
  it("до верхнего предупреждения", () => {
    expect(margin({ ...none, unc: 60, uc: 65 }, 49.5)).toBeCloseTo(10.5);
  });
  it("без порогов — null", () => {
    expect(margin(none, 49.5)).toBeNull();
  });
});
