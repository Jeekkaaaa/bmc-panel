import type { Sensor } from "@/shared/api/types";
import { formatNumber } from "@/shared/format/numbers";
import { buildScale } from "./scale";
import styles from "./RangeBar.module.css";
import { t } from "./i18n";

interface Props {
  sensor: Sensor;
  /** подписи под шкалой: начало, пороги, текущее значение, конец */
  ticks?: boolean;
  large?: boolean;
}

/** Шкала «значение среди порогов BMC». Зоны внимания и аварии приглушены, метка — текущее значение.
 *  Порогов нет — пунктирная полоса без метки: положение без порогов ничего не значит. */
export function RangeBar({ sensor, ticks, large }: Props) {
  const v = sensor.value;
  const sc = buildScale(sensor.thresholds, v);
  const cls = [styles.bar, large ? styles.large : ""].join(" ");
  if (!sc) return <div className={`${cls} ${styles.none}`} role="img" aria-label={t("порогов нет")} />;
  const pos = (x: number) => Math.max(0, Math.min(100, ((x - sc.lo) / (sc.hi - sc.lo)) * 100));
  const ok = sc.zones.find((z) => z.kind === "ok");
  const hasLow = sc.zones[0]?.kind !== "ok";
  const label = t("Значение {v}, нормальный диапазон {from}–{to}", { v: v === null ? t("нет данных") : formatNumber(v), from: formatNumber(ok?.from), to: formatNumber(ok?.to) });
  return (
    <div className={styles.wrap}>
      <div className={cls} role="img" aria-label={label}>
        {sc.zones.map((z, i) => <span key={i} className={styles[z.kind]} style={{ left: `${pos(z.from)}%`, width: `${pos(z.to) - pos(z.from)}%` }} />)}
        {v !== null && !hasLow && <span className={styles.fill} style={{ width: `${pos(v)}%` }} />}
        {v !== null && <span className={styles.mark} style={{ left: `${pos(v)}%` }} />}
      </div>
      {ticks && (
        <div className={`${styles.ticks} mono`} aria-hidden="true">
          <span style={{ left: 0 }}>{formatNumber(sc.lo)}</span>
          {sc.ticks.map((x) => <span key={x} style={{ left: `${pos(x)}%` }}>{formatNumber(x)}</span>)}
          {v !== null && <span className={styles.cur} style={{ left: `${pos(v)}%` }}>{formatNumber(v)}</span>}
          <span className={styles.end}>{formatNumber(sc.hi, 0)}</span>
        </div>
      )}
    </div>
  );
}
