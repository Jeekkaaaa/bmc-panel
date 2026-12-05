import { describe, expect, it } from "vitest";
import { makeLayoutFix } from "./layout";

const XK_Cyrillic_ef = 0x6c6; // ф
const XK_Cyrillic_EF = 0x6e6; // Ф
const XK_Cyrillic_zhe = 0x6d6; // ж
const SHIFT = 0xffe1;

describe("раскладка экрана KVM", () => {
  it("кириллицу шлёт клавишей английской раскладки", () => {
    const fix = makeLayoutFix();
    expect(fix(XK_Cyrillic_ef, "KeyA", true)).toBe("a".charCodeAt(0));
    expect(fix(XK_Cyrillic_ef, "KeyA", false)).toBe("a".charCodeAt(0));
    expect(fix(XK_Cyrillic_zhe, "Semicolon", true)).toBe(";".charCodeAt(0));
  });

  it("с Shift — заглавная, отпускание тем же keysym", () => {
    const fix = makeLayoutFix();
    fix(SHIFT, "ShiftLeft", true);
    expect(fix(XK_Cyrillic_EF, "KeyA", true)).toBe("A".charCodeAt(0));
    fix(SHIFT, "ShiftLeft", false); // Shift отпустили раньше буквы
    expect(fix(XK_Cyrillic_EF, "KeyA", false)).toBe("A".charCodeAt(0));
  });

  it("латиницу, цифры и служебные клавиши не трогает", () => {
    const fix = makeLayoutFix();
    expect(fix("a".charCodeAt(0), "KeyA", true)).toBe("a".charCodeAt(0));
    expect(fix("5".charCodeAt(0), "Digit5", true)).toBe("5".charCodeAt(0));
    expect(fix(0xff0d, "Enter", true)).toBe(0xff0d);
    expect(fix(0x0100044f, "KeyZ", true)).toBe("z".charCodeAt(0)); // юникодный keysym
  });
});
