import type { Sensor } from "@/shared/api/types";
import styles from "./RangeBar.module.css";
import { t } from "./i18n";

/** Шкала «значение в диапазоне порогов»: зелёная зона до верхнего пред. порога, затем жёлтая и красная. */
export function RangeBar({ sensor }: { sensor: Sensor }) {
  const th = sensor.thresholds;
  const v = sensor.value;
  const lows = [th.lnr, th.lc, th.lnc].filter((x): x is number => x !== null);
  const highs = [th.unc, th.uc, th.unr].filter((x): x is number => x !== null);
  if (lows.length === 0 && highs.length === 0) return <span className="muted">{t("порогов нет")}</span>;
  const all = [...lows, ...highs, ...(v === null ? [] : [v])];
  let lo = Math.min(...all);
  let hi = Math.max(...all);
  if (lows.length === 0) lo = Math.min(0, lo);
  if (hi === lo) hi = lo + 1;
  const pad = (hi - lo) * 0.05;
  lo -= lows.length ? pad : 0;
  hi += pad;
  const pos = (x: number) => `${Math.max(0, Math.min(100, ((x - lo) / (hi - lo)) * 100))}%`;
  const okFrom = th.lnc ?? th.lc ?? th.lnr ?? lo;
  const okTo = th.unc ?? th.uc ?? th.unr ?? hi;
  const warnTo = th.uc ?? th.unr ?? hi;
  return (
    <div className={styles.bar} role="img" aria-label={t("Значение {v}, нормальный диапазон {from}–{to}", { v: v ?? t("нет данных"), from: okFrom, to: okTo })}>
      <span className={styles.zone} style={{ left: 0, width: pos(okFrom), background: "var(--crit)" }} />
      <span className={styles.zone} style={{ left: pos(okFrom), width: `calc(${pos(okTo)} - ${pos(okFrom)})`, background: "var(--off)" }} />
      <span className={styles.zone} style={{ left: pos(okTo), width: `calc(${pos(warnTo)} - ${pos(okTo)})`, background: "var(--warn)" }} />
      <span className={styles.zone} style={{ left: pos(warnTo), right: 0, background: "var(--crit)" }} />
      {v !== null && <span className={styles.mark} style={{ left: pos(v) }} />}
    </div>
  );
}
