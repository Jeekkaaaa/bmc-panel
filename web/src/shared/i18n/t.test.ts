import { afterEach, describe, expect, it } from "vitest";
import { makeT, pluralForm, setLangForTest } from "./index";

const t = makeT({ "Найдено {n}": "Found {n}", "день": "day", "дней": "days" });

describe("i18n", () => {
  afterEach(() => setLangForTest("ru"));
  it("русский — как в коде, с подстановкой", () => {
    expect(t("Найдено {n}", { n: 3 })).toBe("Найдено 3");
  });
  it("английский из словаря, без перевода — русский", () => {
    setLangForTest("en");
    expect(t("Найдено {n}", { n: 3 })).toBe("Found 3");
    expect(t("Нет такого")).toBe("Нет такого");
  });
  it("склонение", () => {
    expect(pluralForm(2, "день", "дня", "дней")).toBe("дня");
    expect(pluralForm(11, "день", "дня", "дней")).toBe("дней");
    setLangForTest("en");
    expect(t(pluralForm(1, "день", "дня", "дней"))).toBe("day");
    expect(t(pluralForm(3, "день", "дня", "дней"))).toBe("days");
  });
});
