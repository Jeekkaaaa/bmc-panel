import { getLang } from "./lang";

export type Vars = Record<string, string | number>;
export type Dict = Readonly<Record<string, string>>;
export type T = (ru: string, vars?: Vars) => string;

const fill = (s: string, vars?: Vars) => (vars ? s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s);

/**
 * Переводчик раздела. Ключ — русский текст, как он написан в коде; словарь раздела даёт английский.
 * Подстановки — {имя}: t("Найдено {n}", { n }). Нет перевода — остаётся русский текст.
 */
export function makeT(en: Dict): T {
  return (ru, vars) => fill(getLang() === "en" ? (en[ru] ?? ru) : ru, vars);
}

/**
 * Склонение по числу. Русские формы — ключи словаря; в английском формы one и many
 * переводятся в единственное и множественное число, few берёт перевод many.
 */
export function pluralForm(n: number, one: string, few: string, many: string): string {
  if (getLang() === "en") return Math.abs(n) === 1 ? one : many;
  const m10 = Math.abs(n) % 10;
  const m100 = Math.abs(n) % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}
