import type { Thresholds } from "@/shared/api/types";
import { t } from "../i18n";

export const THRESHOLD_KEYS: Array<{ key: keyof Thresholds; label: string }> = [
  { key: "lnr", label: t("Нижний неустранимый") },
  { key: "lc", label: t("Нижний критический") },
  { key: "lnc", label: t("Нижний предупредительный") },
  { key: "unc", label: t("Верхний предупредительный") },
  { key: "uc", label: t("Верхний критический") },
  { key: "unr", label: t("Верхний неустранимый") },
];

export type ThresholdText = Record<keyof Thresholds, string>;

export function toText(t: Thresholds): ThresholdText {
  const out = {} as ThresholdText;
  for (const { key } of THRESHOLD_KEYS) out[key] = t[key] === null || t[key] === undefined ? "" : String(t[key]).replace(".", ",");
  return out;
}

/** Пустое поле → null. Запятая допускается как десятичный знак. Ошибка — текст для человека. */
export function fromText(text: ThresholdText): { ok: true; value: Thresholds } | { ok: false; error: string } {
  const value = {} as Thresholds;
  for (const { key, label } of THRESHOLD_KEYS) {
    const raw = text[key].trim().replace(",", ".");
    if (raw === "") { value[key] = null; continue; }
    const n = Number(raw);
    if (!Number.isFinite(n)) return { ok: false, error: t("«{label}»: нужно число", { label }) };
    value[key] = n;
  }
  return { ok: true, value };
}
