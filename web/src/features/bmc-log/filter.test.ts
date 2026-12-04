import { describe, expect, it } from "vitest";
import type { BmcLogin } from "@/shared/api/types";
import { filterLog, topIPs } from "./filter";

const e = (ip: string, severity: "ok" | "warn" = "ok"): BmcLogin => ({ time: "", channel: "веб", action: "вход", ip, user: "u", severity, raw: "" });

describe("журнал входов в BMC", () => {
  it("только неудачные", () => {
    expect(filterLog([e("a"), e("b", "warn")], "failed").map((x) => x.ip)).toEqual(["b"]);
  });
  it("частые адреса", () => {
    expect(topIPs([e("1"), e("2"), e("2"), e("")])).toEqual([{ ip: "2", count: 2 }, { ip: "1", count: 1 }]);
  });
});
