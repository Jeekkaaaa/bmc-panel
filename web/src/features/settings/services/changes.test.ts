import { describe, expect, it } from "vitest";
import type { BmcService } from "@/shared/api/types";
import { changedServices, dangerousChanges } from "./changes";

const svc = (id: number, over: Partial<BmcService> = {}): BmcService => ({
  id, name: "n", title: "t", enabled: true, nsPort: 80, secPort: 443, timeout: 1800, iface: "both", usedByPanel: false, ...over,
});

describe("изменения служб", () => {
  const server = [svc(1), svc(2, { usedByPanel: true })];
  it("находит изменённые", () => {
    expect(changedServices(server, [svc(1, { timeout: 60 }), svc(2, { usedByPanel: true })]).map((s) => s.id)).toEqual([1]);
  });
  it("выделяет опасное выключение", () => {
    expect(dangerousChanges(server, [svc(1), svc(2, { usedByPanel: true, enabled: false })]).map((s) => s.id)).toEqual([2]);
  });
});
