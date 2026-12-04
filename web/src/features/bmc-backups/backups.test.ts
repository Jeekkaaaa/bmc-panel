import { describe, expect, it } from "vitest";
import type { BackupTask } from "@/shared/api/types";
import { formatSize, sectionCounts, taskRunning, taskText } from "./backups";

const base: BackupTask = { kind: "backup", step: "BMC собирает копию", started: "2026-12-04T18:00:00Z", finished: null, error: "", id: 0, note: "" };

describe("taskText", () => {
  it("идёт", () => {
    expect(taskRunning(base)).toBe(true);
    expect(taskText(base)).toBe("Копия настроек: BMC собирает копию…");
  });
  it("готово и без изменений", () => {
    const done = { ...base, finished: "2026-12-04T18:00:20Z" };
    expect(taskRunning(done)).toBe(false);
    expect(taskText({ ...done, id: 7 })).toBe("Копия №7 сохранена");
    expect(taskText({ ...done, note: "настройки не менялись с копии №6" })).toBe(
      "Проверка прошла, новая копия не нужна: настройки не менялись с копии №6",
    );
  });
  it("восстановление и ошибка", () => {
    const r = { ...base, kind: "restore" as const, finished: "x", id: 3, note: "текущие настройки сохранены в копии №9" };
    expect(taskText(r)).toBe("Настройки из копии №3 отправлены в BMC; текущие настройки сохранены в копии №9");
    expect(taskText({ ...r, error: "BMC ответил кодом 0x01" })).toBe("Восстановление настроек не удалось: BMC ответил кодом 0x01");
  });
});

describe("sectionCounts", () => {
  it("считает и сортирует", () => {
    const f = (section: string) => ({ name: "/x", size: 1, encrypted: false, section });
    expect(sectionCounts([f("Сеть"), f("IPMI"), f("Сеть")])).toEqual([{ section: "Сеть", count: 2 }, { section: "IPMI", count: 1 }]);
  });
  it("размер", () => {
    expect(formatSize(900)).toBe("900 Б");
    expect(formatSize(201584)).toBe("197 КБ");
  });
});
