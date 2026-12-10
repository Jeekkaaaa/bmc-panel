import type { Sensor, Status, Thresholds } from "@/shared/api/types";
import { formatNumber } from "@/shared/format/numbers";
import { margin } from "@/shared/ui/scale";
import { t } from "./i18n";

export const STATE_TEXT: Record<Status, string> = { ok: t("Норма"), warn: t("Внимание"), crit: t("Авария"), off: t("Нет данных") };

/** Пороги одной строкой: «100 / 110» — предупреждение и авария; для датчика с нижними и верхними — нормальный диапазон. */
export function thresholdsText(th: Thresholds): string | null {
  const warnHi = th.unc, critHi = th.uc ?? th.unr, warnLo = th.lnc, critLo = th.lc ?? th.lnr;
  const hasHi = warnHi !== null || critHi !== null;
  const hasLo = warnLo !== null || critLo !== null;
  if (hasHi && hasLo) return `${formatNumber(warnLo ?? critLo)} – ${formatNumber(warnHi ?? critHi)}`;
  if (hasHi) return `${formatNumber(warnHi)} / ${formatNumber(critHi)}`;
  if (hasLo) return `${formatNumber(warnLo)} / ${formatNumber(critLo)}`;
  return null;
}

export type TempGroup = "cpu" | "memory" | "board";
export const TEMP_GROUP_TITLE: Record<TempGroup, string> = { cpu: t("Процессоры"), memory: t("Память"), board: t("Плата и корпус") };

/** Группа датчика температуры по имени, как их называет BMC: «CPU1 DIMM A0» — память, «CPU1 VR Temp» — процессоры. */
export function tempGroup(name: string): TempGroup {
  if (/DIMM/i.test(name)) return "memory";
  if (/^CPU\d*\b|\bCPU\d*\s*(VR|Temp)\b/i.test(name)) return "cpu";
  return "board";
}

/** Датчик ближе всех к порогу предупреждения (у кого пороги есть). */
export function closest(sensors: Sensor[]): { sensor: Sensor; margin: number } | null {
  let best: { sensor: Sensor; margin: number } | null = null;
  for (const s of sensors) {
    const m = margin(s.thresholds, s.value);
    if (m !== null && (!best || m < best.margin)) best = { sensor: s, margin: m };
  }
  return best;
}

/** Нижний аварийный порог, общий для всех вентиляторов; разные — null. */
export function commonFanLimit(fans: Sensor[]): number | null {
  const limits = fans.map((f) => f.thresholds.lc ?? f.thresholds.lnr);
  const first = limits[0];
  return first !== undefined && first !== null && limits.every((l) => l === first) ? first : null;
}
