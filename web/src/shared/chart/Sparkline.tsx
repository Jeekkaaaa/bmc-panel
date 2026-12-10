import type { HistorySeries } from "@/shared/api/types";
import { segments } from "./series";
import styles from "./Sparkline.module.css";

interface Props { series?: HistorySeries; width?: number; height?: number; label?: string }

/** Мини-график без осей: как менялось значение за период. Нет истории — пусто, без заглушки. */
export function Sparkline({ series, width = 92, height = 22, label }: Props) {
  const pts = series?.points.filter((p): p is [number, number] => p[1] !== null) ?? [];
  if (pts.length < 2) return <span className={styles.empty} style={{ width, height }} aria-hidden="true" />;
  const t0 = pts[0]![0];
  const t1 = pts[pts.length - 1]![0];
  const vals = pts.map((p) => p[1]);
  let lo = Math.min(...vals);
  let hi = Math.max(...vals);
  if (hi - lo < 1e-9) { lo -= 1; hi += 1; }
  const x = (t: number) => 1 + ((t - t0) / Math.max(1, t1 - t0)) * (width - 5);
  const y = (v: number) => 2 + (1 - (v - lo) / (hi - lo)) * (height - 4);
  const last = pts[pts.length - 1]!;
  return (
    <svg className={styles.spark} width={width} height={height} viewBox={`0 0 ${width} ${height}`} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {segments(series!.points).map((seg, i) => (
        <polyline key={i} points={seg.map(([t, v]) => `${x(t).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} />
      ))}
      <circle cx={x(last[0])} cy={y(last[1])} r="2.2" />
    </svg>
  );
}
