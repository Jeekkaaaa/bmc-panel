import { describe, expect, it } from "vitest";
import type { HealthItem, Sensor } from "@/shared/api/types";
import { leadText, warmest } from "./summary";

const h = (title: string, status: HealthItem["status"]): HealthItem => ({ key: title, title, status, text: "" });
const temp = (name: string, value: number | null, hidden = false): Sensor => ({
  name, kind: "temp", value, unit: "°C", status: "ok", hidden, note: "",
  thresholds: { lnr: null, lc: null, lnc: null, unc: null, uc: null, unr: null },
});

describe("leadText", () => {
  it("всё в норме, «нет данных» не считается отклонением", () => {
    expect(leadText([h("Процессоры", "ok"), h("Блок питания", "off")])).toMatch(/^Отклонений нет/);
  });
  it("авария впереди внимания", () => {
    expect(leadText([h("Охлаждение", "warn"), h("Диски", "crit")])).toBe("Авария: Диски, Охлаждение.");
  });
});

describe("warmest", () => {
  it("скрытые и пустые не считаются", () => {
    expect(warmest([temp("A", 40), temp("B", 70, true), temp("C", null), temp("D", 50)])?.name).toBe("D");
  });
});
