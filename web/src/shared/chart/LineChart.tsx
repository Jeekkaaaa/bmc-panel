import type { HistorySeries } from "@/shared/api/types";
import { formatNumber } from "@/shared/format/numbers";
import { formatTime } from "@/shared/format/dates";
import { niceRange, segments, seriesStats } from "./series";
import styles from "./LineChart.module.css";
import { t } from "./i18n";

interface Props {
  title: string;
  series: HistorySeries[];
  /** подписи в легенде вместо name датчика */
  labels?: Record<string, string>;
  colors?: string[];
  /** фиксированный нижний край оси (например 0) */
  floor?: number;
  periodSeconds: number;
  loading?: boolean;
  error?: string | null;
}

const W = 300;
const H = 120;
const DEFAULT_COLORS = ["var(--s1)", "var(--s2)"];

/** График в стиле Grafana: ось Y, сетка, ось времени, легенда-таблица «мин / макс / сейчас». */
export function LineChart({ title, series, labels = {}, colors = DEFAULT_COLORS, floor, periodSeconds, loading, error }: Props) {
  const all = series.flatMap((s) => s.points.filter((p) => p[1] !== null) as Array<[number, number]>);
  const hasData = all.length > 0;
  const tMax = hasData ? Math.max(...all.map((p) => p[0])) : 0;
  const tMin = tMax - periodSeconds;
  const vals = all.map((p) => p[1]);
  const range = niceRange(floor ?? (hasData ? Math.min(...vals) : 0), hasData ? Math.max(...vals) : 1);
  const lo = floor ?? range.lo;
  const hi = range.hi;
  const x = (t: number) => ((t - tMin) / periodSeconds) * W;
  const y = (v: number) => H - 1 - ((v - lo) / (hi - lo)) * (H - 2);
  const unit = series[0]?.unit ?? "";
  const showDate = periodSeconds > 86400;
  const xticks = [0, 1, 2, 3].map((i) => tMin + (periodSeconds * i) / 3);

  return (
    <section className={styles.chart}>
      <div className={styles.title}>{title}</div>
      <div className={styles.plot}>
        <div className={styles.yaxis} style={{ height: H }}>
          <span>{formatNumber(hi)}</span>
          <span>{formatNumber((hi + lo) / 2)}</span>
          <span>{formatNumber(lo)}</span>
        </div>
        <div className={styles.canvas}>
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} preserveAspectRatio="none" role="img" aria-label={`${title}${unit ? `, ${unit}` : ""}`}>
            {[1, H / 2, H - 1].map((gy) => <line key={gy} x1="0" y1={gy} x2={W} y2={gy} stroke="var(--grid)" />)}
            {[W / 3, (2 * W) / 3].map((gx) => <line key={gx} x1={gx} y1="0" x2={gx} y2={H} stroke="var(--grid)" />)}
            {hasData && series.map((s, i) =>
              segments(s.points).map((seg, k) => (
                <polyline
                  key={`${s.name}-${k}`}
                  points={seg.map(([t, v]) => `${x(t).toFixed(1)},${y(v).toFixed(1)}`).join(" ")}
                  fill="none"
                  stroke={colors[i % colors.length]}
                  strokeWidth="1.6"
                  vectorEffect="non-scaling-stroke"
                />
              )),
            )}
          </svg>
          {!hasData && <div className={styles.empty}>{error ? error : loading ? t("Загрузка…") : t("Нет данных за период")}</div>}
        </div>
      </div>
      <div className={styles.xaxis}>
        {hasData && xticks.map((t) => <span key={t}>{formatTime(t, showDate)}</span>)}
      </div>
      <table className={styles.legend}>
        <thead>
          <tr><th><span className="visually-hidden">{t("Ряд")}</span></th><th>{t("мин")}</th><th>{t("макс")}</th><th>{t("сейчас")}</th></tr>
        </thead>
        <tbody>
          {series.map((s, i) => {
            const st = seriesStats(s);
            return (
              <tr key={s.name}>
                <td><span className={styles.swatch} style={{ background: colors[i % colors.length] }} />{labels[s.name] ?? s.name}</td>
                <td>{formatNumber(st.min)}</td>
                <td>{formatNumber(st.max)}</td>
                <td className={styles.now}>{formatNumber(st.now)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}
