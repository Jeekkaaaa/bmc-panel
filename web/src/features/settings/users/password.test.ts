import { describe, expect, it } from "vitest";
import { checkPassword } from "./password";

describe("пароль BMC", () => {
  it("при правке пустой пароль — не менять", () => {
    expect(checkPassword("", "", false)).toBeNull();
    expect(checkPassword("", "", true)).not.toBeNull();
  });
  it("длина и совпадение", () => {
    expect(checkPassword("a".repeat(17), "a".repeat(17), true)).not.toBeNull();
    expect(checkPassword("abcdefgh", "abcdefgx", true)).toBe("Пароли не совпадают");
    expect(checkPassword("abcdefgh", "abcdefgh", true)).toBeNull();
  });
  it("не ASCII отвергается", () => {
    expect(checkPassword("пароль12", "пароль12", true)).not.toBeNull();
  });
});
