import type { Thresholds } from "@/shared/api/types";

export const THRESHOLD_KEYS: Array<{ key: keyof Thresholds; label: string }> = [
  { key: "lnr", label: "Нижний неустранимый" },
  { key: "lc", label: "Нижний критический" },
  { key: "lnc", label: "Нижний предупредительный" },
  { key: "unc", label: "Верхний предупредительный" },
  { key: "uc", label: "Верхний критический" },
  { key: "unr", label: "Верхний неустранимый" },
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
    if (!Number.isFinite(n)) return { ok: false, error: `«${label}»: нужно число` };
    value[key] = n;
  }
  return { ok: true, value };
}
