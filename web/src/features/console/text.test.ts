import { describe, expect, it } from "vitest";
import { planText, typeSeconds } from "./text";

describe("вставка текста на сервер", () => {
  it("латиница, цифры и знаки — как есть", () => {
    expect(planText("Ab1 !~").keysyms).toEqual([0x41, 0x62, 0x31, 0x20, 0x21, 0x7e]);
  });
  it("перевод строки — Enter, в том числе из Windows", () => {
    expect(planText("a\r\nb\n").keysyms).toEqual([0x61, 0xff0d, 0x62, 0xff0d]);
  });
  it("кириллица и эмодзи не вводятся и перечисляются без повторов", () => {
    const p = planText("ls привет п");
    expect(p.keysyms).toEqual([0x6c, 0x73, 0x20, 0x20]);
    expect(p.unsupported).toEqual(["п", "р", "и", "в", "е", "т"]);
  });
  it("время ввода", () => {
    expect(typeSeconds(400)).toBe(10);
  });
});
