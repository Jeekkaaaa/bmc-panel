import { describe, expect, it } from "vitest";
import type { BmcEvent } from "@/shared/api/types";
import { flapIds, groupFlaps } from "./eventGroups";

const ev = (id: number, over: Partial<BmcEvent>): BmcEvent => ({
  id, time: null, sensor: "System Fan1", message: "m", original: "", severity: "warn", known: false, note: "",
  threshold: "Lower Non-critical", asserted: true, ...over,
});

describe("склейка повторов", () => {
  it("склеивает подряд идущие записи одного датчика об одном пороге", () => {
    const items = [ev(10, {}), ev(9, { severity: "ok", asserted: false }), ev(8, {}), ev(7, { severity: "ok", asserted: false }), ev(6, {}), ev(5, { sensor: "P5V_AUX" })];
    const rows = groupFlaps(items);
    expect(rows.map((r) => r.kind)).toEqual(["flap", "event"]);
    const flap = rows[0];
    if (flap?.kind !== "flap") throw new Error("ждали склейку");
    expect(flap.alarms).toBe(3);
    expect(flapIds(flap)).toBe("6–10");
  });
  it("короткие серии и записи не о пороге не трогает", () => {
    const items = [ev(4, {}), ev(3, { severity: "ok", asserted: false }), ev(2, { threshold: undefined }), ev(1, { threshold: undefined })];
    expect(groupFlaps(items).map((r) => r.kind)).toEqual(["event", "event", "event", "event"]);
  });
  it("разный порог — разные серии", () => {
    const items = [ev(4, {}), ev(3, {}), ev(2, { threshold: "Lower Critical" }), ev(1, { threshold: "Lower Critical" })];
    expect(groupFlaps(items).every((r) => r.kind === "event")).toBe(true);
  });
});
