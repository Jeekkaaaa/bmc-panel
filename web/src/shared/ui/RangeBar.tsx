import type { Sensor } from "@/shared/api/types";
import styles from "./RangeBar.module.css";

/** Шкала «значение в диапазоне порогов»: зелёная зона до верхнего пред. порога, затем жёлтая и красная. */
export function RangeBar({ sensor }: { sensor: Sensor }) {
  const t = sensor.thresholds;
  const v = sensor.value;
  const lows = [t.lnr, t.lc, t.lnc].filter((x): x is number => x !== null);
  const highs = [t.unc, t.uc, t.unr].filter((x): x is number => x !== null);
  if (lows.length === 0 && highs.length === 0) return <span className="muted">порогов нет</span>;
  const all = [...lows, ...highs, ...(v === null ? [] : [v])];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (lows.length === 0) lo = Math.min(0, lo);
  if (hi === lo) hi = lo + 1;
  const pad = (hi - lo) * 0.05;
  lo -= lows.length ? pad : 0;
  hi += pad;
  const pos = (x: number) => `${Math.max(0, Math.min(100, ((x - lo) / (hi - lo)) * 100))}%`;
  const okFrom = t.lnc ?? t.lc ?? t.lnr ?? lo;
  const okTo = t.unc ?? t.uc ?? t.unr ?? hi;
  const warnTo = t.uc ?? t.unr ?? hi;
  return (
    <div className={styles.bar} role="img" aria-label={`Значение ${v ?? "нет данных"}, нормальный диапазон ${okFrom}–${okTo}`}>
      <span className={styles.zone} style={{ left: 0, width: pos(okFrom), background: "var(--crit)" }} />
      <span className={styles.zone} style={{ left: pos(okFrom), width: `calc(${pos(okTo)} - ${pos(okFrom)})`, background: "var(--off)" }} />
      <span className={styles.zone} style={{ left: pos(okTo), width: `calc(${pos(warnTo)} - ${pos(okTo)})`, background: "var(--warn)" }} />
      <span className={styles.zone} style={{ left: pos(warnTo), right: 0, background: "var(--crit)" }} />
      {v !== null && <span className={styles.mark} style={{ left: pos(v) }} />}
    </div>
  );
}
