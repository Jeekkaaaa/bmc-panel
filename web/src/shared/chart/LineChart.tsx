import type { HistorySeries } from "@/shared/api/types";
import { formatNumber } from "@/shared/format/numbers";
import { formatTime } from "@/shared/format/dates";
import { niceRange, niceTicks, segments, seriesStats, type Usual } from "./series";
import { useWidth } from "./useWidth";
import styles from "./LineChart.module.css";
import { t } from "./i18n";

interface Props {
  title: string;
  /** строка под заголовком: единица и пояснение */
  subtitle?: string;
  series: HistorySeries[];
  /** подписи вместо name датчика */
  labels?: Record<string, string>;
  /** фиксированный нижний край оси (например 0) */
  floor?: number;
  periodSeconds: number;
  /** большой график: выше, подписи значений у концов линий, разброс под текущими значениями */
  large?: boolean;
  /** полоса «обычно» — только посчитанная по истории (usualRange), иначе не передавать */
  usual?: Usual | null;
  /** единица у текущих значений */
  unit?: string;
  /** сколько первых рядов рисовать линией; остальные — только числом в шапке (другой масштаб) */
  plotted?: number;
  loading?: boolean;
  error?: string | null;
}

const SERIES = ["s1", "s2"] as const;
const PAD = { l: 34, r: 8, t: 6, b: 22 };

/** График: текущие значения крупно в шапке, ниже линии с сеткой и осью времени. Цвет рядов нейтральный. */
export function LineChart({ title, subtitle, series, labels = {}, floor, periodSeconds, large, usual, unit, plotted, loading, error }: Props) {
  const drawn = series.slice(0, plotted ?? series.length);
  const { ref, width } = useWidth<HTMLDivElement>();
  const H = large ? 210 : 70;
  const padR = large ? 46 : PAD.r;
  const all = drawn.flatMap((s) => s.points.filter((p): p is [number, number] => p[1] !== null));
  const hasData = all.length > 0;
  const tMax = hasData ? Math.max(...all.map((p) => p[0])) : 0;
  const tMin = tMax - periodSeconds;
  const vals = all.map((p) => p[1]);
  if (usual) vals.push(usual.lo, usual.hi);
  const range = niceRange(floor ?? (hasData ? Math.min(...vals) : 0), hasData ? Math.max(...vals) : 1, large ? 3 : 1);
  const lo = floor ?? range.lo;
  const hi = range.hi;
  const plotW = Math.max(10, width - PAD.l - padR);
  const plotH = H - PAD.t - PAD.b;
  const x = (tt: number) => PAD.l + ((tt - tMin) / periodSeconds) * plotW;
  const y = (v: number) => PAD.t + (1 - (v - lo) / (hi - lo || 1)) * plotH;
  const yticks = large ? niceTicks(lo, hi, 3) : [lo, hi];
  const showDate = periodSeconds > 86400;
  const xticks = (large ? [0, 1, 2, 3] : [0, 3]).map((i) => tMin + (periodSeconds * i) / 3);
  const stats = series.map(seriesStats);
  const ends = drawn.map((s, i) => ({ i, v: stats[i]?.now ?? null, tt: lastTime(s) })).filter((e) => e.v !== null && e.tt !== null) as Array<{ i: number; v: number; tt: number }>;
  // Подписи у концов линий не налезают друг на друга.
  const endY = ends.map((e) => y(e.v));
  if (endY.length === 2 && Math.abs((endY[0] ?? 0) - (endY[1] ?? 0)) < 14) {
    const up = (endY[0] ?? 0) <= (endY[1] ?? 0) ? 0 : 1;
    const mid = ((endY[0] ?? 0) + (endY[1] ?? 0)) / 2;
    endY[up] = mid - 7; endY[1 - up] = mid + 7;
  }

  return (
    <section className={large ? `${styles.chart} ${styles.large}` : styles.chart}>
      <div className={styles.head}>
        <div className={styles.titles}>
          <h3 className={styles.title}>{title}</h3>
          {subtitle && <span className={styles.subtitle}>{subtitle}</span>}
        </div>
        <div className={styles.now}>
          {series.map((s, i) => (
            <div key={s.name} className={styles.nv}>
              <span className={styles.key}>{i < drawn.length && <i className={`${styles.sw} ${styles[SERIES[i % 2]!]}`} />}{labels[s.name] ?? s.name}</span>
              <b className={`${styles.val} ${i >= drawn.length ? styles.dim : ""} num-tight`}>{formatNumber(stats[i]?.now)}{unit && large && <span className="unit">{unit}</span>}</b>
              {large && stats[i]?.min !== null && <span className={`${styles.mm} num-tight`}>{formatNumber(stats[i]?.min)} – {formatNumber(stats[i]?.max)}</span>}
            </div>
          ))}
        </div>
      </div>
      <div ref={ref} className={styles.canvas}>
        <svg width={width} height={H} role="img" aria-label={`${title}${subtitle ? `, ${subtitle}` : ""}`}>
          {usual && hasData && (
            <g>
              <rect className={styles.band} x={PAD.l} width={plotW} y={y(usual.hi)} height={Math.max(1, y(usual.lo) - y(usual.hi))}>
                <title>{t("10–90 % показаний за последние 7 дней")}</title>
              </rect>
              {large && <text className={styles.bandLabel} x={PAD.l + 8} y={y(usual.hi) + 13}>{t("обычно {lo}–{hi}", { lo: formatNumber(usual.lo, 0), hi: formatNumber(usual.hi, 0) })}{unit ? ` ${unit}` : ""}</text>}
            </g>
          )}
          {yticks.map((v) => (
            <g key={v}>
              <line className={styles.grid} x1={PAD.l} x2={PAD.l + plotW} y1={y(v)} y2={y(v)} />
              <text className={styles.ax} x={PAD.l - 8} y={y(v) + 3.5} textAnchor="end">{formatNumber(v)}</text>
            </g>
          ))}
          {hasData && xticks.map((tt, i) => (
            <text key={tt} className={styles.ax} x={x(tt)} y={H - 4} textAnchor={i === 0 ? "start" : i === xticks.length - 1 ? "end" : "middle"}>{formatTime(tt, showDate)}</text>
          ))}
          {hasData && drawn.map((s, i) =>
            segments(s.points).map((seg, k) => (
              <polyline key={`${s.name}-${k}`} className={styles[`l${(i % 2) + 1}`]} points={seg.map(([tt, v]) => `${x(tt).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} />
            )),
          )}
          {ends.map((e, n) => (
            <g key={e.i}>
              <circle className={styles[`d${(e.i % 2) + 1}`]} cx={x(e.tt)} cy={y(e.v)} r={large ? 3 : 2.5} />
              {large && <text className={`${styles.end} ${styles[`e${(e.i % 2) + 1}`]}`} x={x(e.tt) + 8} y={(endY[n] ?? 0) + 4}>{formatNumber(e.v)}</text>}
            </g>
          ))}
        </svg>
        {!hasData && <div className={styles.empty}>{error ? error : loading ? t("Загрузка…") : t("Нет данных за период")}</div>}
      </div>
      <table className="visually-hidden">
        <thead><tr><th>{t("Ряд")}</th><th>{t("мин")}</th><th>{t("макс")}</th><th>{t("сейчас")}</th></tr></thead>
        <tbody>
          {series.map((s, i) => (
            <tr key={s.name}><td>{labels[s.name] ?? s.name}</td><td>{formatNumber(stats[i]?.min)}</td><td>{formatNumber(stats[i]?.max)}</td><td>{formatNumber(stats[i]?.now)}</td></tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function lastTime(s: HistorySeries): number | null {
  for (let i = s.points.length - 1; i >= 0; i--) if (s.points[i]?.[1] !== null) return s.points[i]?.[0] ?? null;
  return null;
}
