import { describe, expect, it } from "vitest";
import { niceTicks, quantile, usualRange } from "./series";

const hourly = (hours: number, f: (i: number) => number) => ({
  name: "CPU1 Temp", unit: "°C",
  points: Array.from({ length: hours }, (_, i) => [1_700_000_000 + i * 3600, f(i)] as [number, number | null]),
});

describe("usualRange", () => {
  it("мало истории — полосы нет", () => {
    expect(usualRange([hourly(10, () => 40)])).toBeNull();
  });
  it("история меньше суток — полосы нет, даже если точек много", () => {
    const s = { name: "x", unit: "", points: Array.from({ length: 200 }, (_, i) => [i * 60, 40] as [number, number | null]) };
    expect(usualRange([s])).toBeNull();
  });
  it("10–90 % показаний за неделю", () => {
    const u = usualRange([hourly(168, (i) => i % 100)]);
    expect(u).not.toBeNull();
    expect(u?.lo).toBeGreaterThan(5);
    expect(u?.hi).toBeLessThan(95);
  });
  it("пропуски не считаются", () => {
    const u = usualRange([hourly(168, (i) => (i % 2 ? null as unknown as number : 40))]);
    expect(u).toMatchObject({ lo: 40, hi: 40 });
  });
});

describe("quantile и деления", () => {
  it("квантиль с интерполяцией", () => {
    expect(quantile([0, 10], 0.5)).toBe(5);
  });
  it("деления с красивым шагом", () => {
    expect(niceTicks(35, 50)).toEqual([35, 40, 45, 50]);
  });
});
