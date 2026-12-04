import { describe, expect, it } from "vitest";
import { isIPv4, isNetmask } from "./ipv4";

describe("адреса IPv4", () => {
  it("принимает и отвергает адреса", () => {
    expect(isIPv4("192.0.2.107")).toBe(true);
    expect(isIPv4("256.0.0.1")).toBe(false);
    expect(isIPv4("10.0.0")).toBe(false);
  });
  it("проверяет маску", () => {
    expect(isNetmask("255.255.255.0")).toBe(true);
    expect(isNetmask("255.0.255.0")).toBe(false);
    expect(isNetmask("0.0.0.0")).toBe(false);
  });
});
