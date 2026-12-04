import { describe, expect, it } from "vitest";
import { basePath } from "./base";

const doc = (href: string | null) => ({ querySelector: () => (href === null ? null : { getAttribute: () => href }) }) as unknown as Document;

describe("префикс панели", () => {
  it("без <base> — корень", () => expect(basePath(doc(null))).toBe(""));
  it("со слешем на конце", () => expect(basePath(doc("/absproxy/8095/"))).toBe("/absproxy/8095"));
});
