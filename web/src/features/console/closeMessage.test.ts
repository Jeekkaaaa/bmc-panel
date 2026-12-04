import { describe, expect, it } from "vitest";
import { closeMessage, solUrl } from "./useSolSession";

describe("консоль SOL", () => {
  it("код 4409 — консоль уже открыта", () => {
    expect(closeMessage(4409)).toContain("уже открыта в другой вкладке");
  });
  it("адрес сокета по схеме страницы", () => {
    expect(solUrl({ protocol: "https:", host: "a:1" }, "")).toBe("wss://a:1/api/sol");
    expect(solUrl({ protocol: "http:", host: "a:1" }, "/absproxy/8095")).toBe("ws://a:1/absproxy/8095/api/sol");
  });
});
