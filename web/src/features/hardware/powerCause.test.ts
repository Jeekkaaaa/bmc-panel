import { describe, expect, it } from "vitest";
import { powerCause } from "./powerCause";

describe("причина события питания", () => {
  it("переводит известные", () => {
    expect(powerCause("command")).toBe("команда IPMI");
    expect(powerCause("ac-failed, fault")).toBe("пропадание сети, сбой питания");
  });
  it("пустое и незнакомое", () => {
    expect(powerCause("")).toBe("—");
    expect(powerCause("something")).toBe("something");
  });
});
