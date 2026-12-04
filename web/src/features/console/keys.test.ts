import { describe, expect, it } from "vitest";
import { COMBO_GROUPS, comboEvents, fn, snapshotName } from "./keys";

describe("сочетания клавиш экрана", () => {
  it("F-клавиши по порядку", () => {
    expect(fn(1)).toEqual({ keysym: 0xffbe, code: "F1" });
    expect(fn(12)).toEqual({ keysym: 0xffc9, code: "F12" });
  });
  it("нажать по порядку, отпустить в обратном", () => {
    const vt1 = COMBO_GROUPS.flatMap((g) => g.combos).find((c) => c.id === "vt1")!;
    expect(comboEvents(vt1.keys).map((e) => `${e.down ? "+" : "-"}${e.key.code}`)).toEqual([
      "+ControlLeft", "+AltLeft", "+F1", "-F1", "-AltLeft", "-ControlLeft",
    ]);
  });
  it("у сочетаний разные id", () => {
    const ids = COMBO_GROUPS.flatMap((g) => g.combos.map((c) => c.id));
    expect(new Set(ids).size).toBe(ids.length);
  });
  it("имя файла снимка", () => {
    expect(snapshotName("rd450x", new Date(2026, 11, 4, 18, 5, 1))).toBe("rd450x-2026-12-04-180501.png");
  });
});
