import { describe, expect, it } from "vitest";
import { candidateKind, checkProgress, isIPv4, passwordStrength, scanPercent } from "./setup";

describe("мастер настройки", () => {
  it("оценивает пароль", () => {
    expect(passwordStrength("").score).toBe(0);
    expect(passwordStrength("short").score).toBe(1);
    expect(passwordStrength("abcdefghijkl").score).toBe(2);
    expect(passwordStrength("correct-horse-battery").score).toBe(3);
    expect(passwordStrength("Пароль-на-русском-1").score).toBe(3);
  });
  it("проверяет адрес", () => {
    expect(isIPv4("192.0.2.107")).toBe(true);
    expect(isIPv4(" 192.0.2.107 ")).toBe(true);
    expect(isIPv4("192.0.2.300")).toBe(false);
    expect(isIPv4("bmc.local")).toBe(false);
  });
  it("называет найденное", () => {
    expect(candidateKind({ ip: "a", vendor: "AMI MegaRAC", title: "Megarac SP", web: true, kvm: true, ms: 1 }).name).toBe("AMI MegaRAC · Megarac SP");
    expect(candidateKind({ ip: "a", web: false, kvm: false, ms: 1 }).name).toBe("IPMI без веба");
  });
  it("считает ход", () => {
    expect(scanPercent({ running: true, done: 128, total: 512, subnets: null, found: null })).toBe(25);
    expect(scanPercent(null)).toBe(0);
    expect(checkProgress([
      { key: "a", title: "", state: "ok" },
      { key: "b", title: "", state: "run" },
      { key: "c", title: "", state: "wait" },
    ])).toEqual({ done: 1, total: 3 });
  });
});

import { suggestName } from "./setup";
describe("название сервера", () => {
  it("предлагает по модели", () => {
    expect(suggestName("ThinkServer RD450x")).toBe("RD450x");
    expect(suggestName("PowerEdge R730")).toBe("R730");
    expect(suggestName("")).toBe("Сервер");
  });
});
