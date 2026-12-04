import type { HistorySeries } from "@/shared/api/types";

export interface Stats { min: number | null; max: number | null; now: number | null }

export function seriesStats(s: HistorySeries): Stats {
  const vals = s.points.map((p) => p[1]).filter((v): v is number => v !== null);
  if (vals.length === 0) return { min: null, max: null, now: null };
  return { min: Math.min(...vals), max: Math.max(...vals), now: vals[vals.length - 1] ?? null };
}

/** «Красивые» границы оси: шаг 1/2/5 × 10^n. */
export function niceRange(min: number, max: number, ticks = 3): { lo: number; hi: number } {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return { lo: 0, hi: 1 };
  if (max === min) { max = min + 1; }
  const raw = (max - min) / ticks;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * pow;
  return { lo: Math.floor(min / step) * step, hi: Math.ceil(max / step) * step };
}

/** Разбиение на отрезки по пропускам (null) — линия в пропуске рвётся. */
export function segments(points: HistorySeries["points"]): Array<Array<[number, number]>> {
  const out: Array<Array<[number, number]>> = [];
  let cur: Array<[number, number]> = [];
  for (const [t, v] of points) {
    if (v === null) { if (cur.length) out.push(cur); cur = []; } else cur.push([t, v]);
  }
  if (cur.length) out.push(cur);
  return out;
}
