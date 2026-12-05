import { t } from "./i18n";
import type { CheckStep, SetupCandidate, SetupScan } from "@/shared/api/types";

export const PASSWORD_MIN = 12;

export const STEPS = [t("Учётка"), t("Поиск BMC"), t("Доступ"), t("Готово")] as const;

export type Strength = { score: 0 | 1 | 2 | 3; label: string };

/** Грубая оценка пароля для полоски: длина важнее набора символов. */
export function passwordStrength(p: string): Strength {
  if (p.length === 0) return { score: 0, label: "" };
  if ([...p].length < PASSWORD_MIN) return { score: 1, label: t("короче {n} символов", { n: PASSWORD_MIN }) };
  const kinds = [/[a-zа-яё]/, /[A-ZА-ЯЁ]/, /\d/, /[^\p{L}\d]/u].filter((r) => r.test(p)).length; // i18n-ignore
  if ([...p].length >= 16 && kinds >= 2) return { score: 3, label: t("надёжный") };
  if (kinds >= 3 || [...p].length >= 20) return { score: 3, label: t("надёжный") };
  return { score: 2, label: t("годится") };
}

export function isIPv4(s: string): boolean {
  const m = s.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  return !!m && m.slice(1).every((x) => Number(x) <= 255);
}

/** Что это за устройство — по ответу веба. */
export function candidateKind(c: SetupCandidate): { name: string; note: string } {
  const svc = ["IPMI 2.0", c.web ? t("веб 443") : "", c.kvm ? "KVM 7578" : ""].filter(Boolean).join(", ");
  if (c.vendor) return { name: c.title && c.title !== c.vendor ? `${c.vendor} · ${c.title}` : c.vendor, note: svc };
  if (c.web) return { name: c.title || t("BMC без названия"), note: svc };
  return { name: t("IPMI без веба"), note: t("только IPMI, веб не ответил") };
}

export function scanPercent(s: SetupScan | null): number {
  if (!s || !s.total) return 0;
  return Math.min(100, Math.round((s.done / s.total) * 100));
}

/** «Идёт проверка 2 из 5» — сколько пунктов уже прошли. */
export function checkProgress(steps: CheckStep[]): { done: number; total: number } {
  const done = steps.filter((s) => s.state !== "wait" && s.state !== "run").length;
  return { done, total: steps.length };
}

/** Название по умолчанию: модель из FRU без производителя, у RD450x — коротко. */
export function suggestName(product?: string): string {
  const p = (product ?? "").trim();
  if (/rd450x/i.test(p)) return "RD450x";
  return p.replace(/^(thinkserver|poweredge|proliant)\s+/i, "") || t("Сервер");
}
