import { describe, expect, it } from "vitest";
import { changedKeys, fromText, sameThreshold, toText } from "./thresholdsForm";

const t = { lnr: null, lc: null, lnc: null, unc: 103, uc: 110, unr: 115 };

describe("пороги в форме", () => {
  it("туда и обратно", () => {
    const back = fromText(toText(t));
    expect(back.ok && back.value).toEqual(t);
  });
  it("пустое поле — null, запятая — точка", () => {
    const r = fromText({ ...toText(t), unc: "10,5", uc: "" });
    expect(r.ok && r.value.unc).toBe(10.5);
    expect(r.ok && r.value.uc).toBeNull();
  });
  it("не число — ошибка", () => {
    expect(fromText({ ...toText(t), unr: "abc" }).ok).toBe(false);
  });
});

describe("изменённые пороги", () => {
  it("находит изменённые и не замечает округление BMC", () => {
    const now = { ...t, unc: 98, uc: 110.04 };
    expect(changedKeys(now, t)).toEqual(["unc"]);
  });
  it("заданный и пустой порог — разные", () => {
    expect(sameThreshold(null, 5)).toBe(false);
    expect(sameThreshold(null, null)).toBe(true);
    expect(changedKeys({ ...t, unr: null }, t)).toEqual(["unr"]);
  });
});

