import type { Thresholds } from "@/shared/api/types";

export interface Zone { kind: "ok" | "warn" | "crit"; from: number; to: number }
export interface Scale { lo: number; hi: number; zones: Zone[]; ticks: number[] }

const num = (xs: Array<number | null>) => xs.filter((x): x is number => x !== null);

/** Шкала датчика по порогам BMC: ниже аварийного нижнего — авария, между нижними — внимание,
 *  дальше норма до верхнего предупреждения, затем внимание и авария. Порогов нет — null. */
export function buildScale(th: Thresholds, value: number | null): Scale | null {
  const lows = num([th.lnr, th.lc, th.lnc]);
  const highs = num([th.unc, th.uc, th.unr]);
  if (lows.length === 0 && highs.length === 0) return null;
  const all = [...lows, ...highs, ...(value === null ? [] : [value])];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  // Без нижних порогов или когда они далеко от значения (вентилятор) — шкала с нуля.
  if (lows.length === 0 || (lo >= 0 && lo <= hi * 0.25)) lo = Math.min(0, lo);
  if (hi === lo) hi = lo + 1;
  // Без верхних порогов шкале нужно место справа от значения, с ними — небольшой запас за аварийным.
  hi += (hi - lo) * (highs.length === 0 ? 0.25 : 0.09);
  if (lo !== 0) lo -= (hi - lo) * 0.05;
  if (highs.length === 0) { const step = 10 ** Math.max(0, Math.floor(Math.log10(hi)) - 1); hi = Math.ceil(hi / step) * step; }

  const critLow = th.lc ?? th.lnr;
  const warnLow = th.lnc;
  const warnHigh = th.unc;
  const critHigh = th.uc ?? th.unr;
  const okFrom = warnLow ?? critLow ?? lo;
  const okTo = warnHigh ?? critHigh ?? hi;
  const zones: Zone[] = [];
  if (critLow !== null) zones.push({ kind: "crit", from: lo, to: critLow });
  if (warnLow !== null) zones.push({ kind: "warn", from: critLow ?? lo, to: warnLow });
  zones.push({ kind: "ok", from: okFrom, to: okTo });
  if (warnHigh !== null) zones.push({ kind: "warn", from: warnHigh, to: critHigh ?? hi });
  if (critHigh !== null) zones.push({ kind: "crit", from: critHigh, to: hi });
  const ticks = [critLow, warnLow, warnHigh, critHigh].filter((x): x is number => x !== null);
  return { lo, hi, zones: zones.filter((z) => z.to > z.from), ticks };
}

/** Запас до ближайшего порога предупреждения (или аварии, если предупреждения нет). null — порогов нет. */
export function margin(th: Thresholds, value: number | null): number | null {
  if (value === null) return null;
  const up = th.unc ?? th.uc ?? th.unr;
  const down = th.lnc ?? th.lc ?? th.lnr;
  const m = [up === null ? null : up - value, down === null ? null : value - down].filter((x): x is number => x !== null);
  return m.length ? Math.min(...m) : null;
}
