import { describe, expect, it } from "vitest";
import type { BmcEvent } from "@/shared/api/types";
import { applyFilter, countBySeverity } from "./filters";

const ev = (id: number, over: Partial<BmcEvent>): BmcEvent => ({
  id, time: null, sensor: "S", message: "m", original: "", severity: "info", known: false, note: "", ...over,
});
const items = [ev(1, { severity: "crit", message: "Сбой вентилятора" }), ev(2, { known: true }), ev(3, { severity: "ok", sensor: "PWR" })];

describe("фильтр событий", () => {
  it("считает по серьёзности", () => {
    expect(countBySeverity(items)).toEqual({ all: 3, crit: 1, warn: 0, info: 1, ok: 1 });
  });
  it("скрывает известные и сортирует от новых", () => {
    expect(applyFilter(items, { severity: "all", query: "", hideKnown: true }).map((e) => e.id)).toEqual([3, 1]);
  });
  it("ищет без учёта регистра", () => {
    expect(applyFilter(items, { severity: "all", query: "ВЕНТИЛЯТОРА", hideKnown: false }).map((e) => e.id)).toEqual([1]);
  });
});
