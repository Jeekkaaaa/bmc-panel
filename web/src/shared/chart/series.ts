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

/** Деления оси: «красивый» шаг, 3–5 линий. */
export function niceTicks(lo: number, hi: number, count = 4): number[] {
  if (!(hi > lo)) return [lo];
  const raw = (hi - lo) / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const f = raw / pow;
  const step = (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * pow;
  const out: number[] = [];
  for (let v = Math.ceil(lo / step) * step; v <= hi + step * 1e-9; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

export interface Usual { lo: number; hi: number; spanSeconds: number }

/** Квантиль отсортированного массива, линейная интерполяция. */
export function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return NaN;
  const pos = (sorted.length - 1) * q;
  const i = Math.floor(pos);
  const a = sorted[i] as number;
  const b = sorted[Math.min(i + 1, sorted.length - 1)] as number;
  return a + (b - a) * (pos - i);
}

/** «Обычно»: 10–90 % показаний за историю (все ряды вместе). Считается, только если истории
 *  не меньше minSpan секунд и точек хватает — иначе null, и полосу не рисуем. */
export function usualRange(series: HistorySeries[], minSpan = 86400, minPoints = 48): Usual | null {
  const pts = series.flatMap((s) => s.points.filter((p): p is [number, number] => p[1] !== null));
  if (pts.length < minPoints) return null;
  const times = pts.map((p) => p[0]);
  const span = Math.max(...times) - Math.min(...times);
  if (span < minSpan) return null;
  const vals = pts.map((p) => p[1]).sort((a, b) => a - b);
  return { lo: quantile(vals, 0.1), hi: quantile(vals, 0.9), spanSeconds: span };
}
