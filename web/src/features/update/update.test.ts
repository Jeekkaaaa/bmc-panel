import { describe, expect, it } from "vitest";
import type { UpdateInfo } from "@/shared/api/types";
import { updateBusy, updatePercent, updateStatusText } from "./update";

const base: UpdateInfo = { current: "v0.1.0", latest: null, available: false, checked: null, error: "", auto: true, dev: false, state: "idle", done: 0, total: 0 };

describe("обновление панели", () => {
  it("пишет состояние", () => {
    expect(updateStatusText(base)).toBe("Ещё не проверялось");
    expect(updateStatusText({ ...base, checked: "x" })).toBe("Стоит последний выпуск");
    expect(updateStatusText({ ...base, available: true, latest: { version: "v0.2.0", notes: "", published: "", url: "" } })).toBe("Доступен выпуск v0.2.0");
    expect(updateStatusText({ ...base, dev: true })).toMatch(/разработки/);
    expect(updateStatusText({ ...base, state: "downloading", done: 5 * 1048576, total: 10 * 1048576 })).toBe("Скачиваю: 5 из 10 МБ");
  });
  it("считает ход", () => {
    expect(updatePercent({ ...base, done: 3, total: 4 })).toBe(75);
    expect(updateBusy({ ...base, state: "restarting" })).toBe(true);
    expect(updateBusy({ ...base, state: "failed" })).toBe(false);
  });
});
