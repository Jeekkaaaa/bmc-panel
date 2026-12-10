import { describe, expect, it } from "vitest";
import { worstOf } from "./worst";

const h = (key: string, status: "ok" | "warn" | "crit" | "off") => ({ key, title: key, status, text: "" });

describe("worstOf", () => {
  it("худшее из своих подсистем", () => {
    expect(worstOf([h("cooling", "ok"), h("temps", "warn"), h("disks", "crit")], ["cooling", "temps"])).toBe("warn");
  });
  it("«нет данных» не хуже нормы", () => {
    expect(worstOf([h("psu", "off"), h("voltages", "ok")], ["psu", "voltages"])).toBe("ok");
  });
  it("нет подсистем — null", () => {
    expect(worstOf(undefined, ["cpu"])).toBeNull();
  });
});
