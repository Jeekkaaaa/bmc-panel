import { describe, expect, it } from "vitest";
import { fromText, toText } from "./thresholdsForm";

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
