import type { HistorySeries, Sensor } from "@/shared/api/types";
import { seriesStats } from "@/shared/chart/series";
import { Sparkline } from "@/shared/chart/Sparkline";
import { formatNumber } from "@/shared/format/numbers";
import { Button, RangeBar, StatusIcon } from "@/shared/ui";
import { STATE_TEXT } from "./sensorView";
import { stoppedFan, useHideSensor } from "./useHideSensor";
import styles from "./FanCards.module.css";
import { t } from "./i18n";

interface Props { fans: Sensor[]; history?: Record<string, HistorySeries>; periodLabel: string; empty: string; onChanged?: () => void }

/** Вентилятор — карточка: обороты крупно, ход за период, шкала с аварийным порогом BMC. */
export function FanCards({ fans, history, periodLabel, empty, onChanged }: Props) {
  const hide = useHideSensor(onChanged);
  if (fans.length === 0) return <p className="muted">{empty}</p>;
  return (
    <div className={styles.grid}>
      {fans.map((f) => {
        const h = history?.[f.name];
        const st = h ? seriesStats(h) : null;
        return (
          <article key={f.name} className={`${styles.card} ${styles[f.status] ?? ""}`}>
            <div className={styles.head}>
              <div className={styles.who}>
                <h3 className={styles.name}>{f.name}</h3>
                <span className={styles.state}><StatusIcon status={f.status} size={14} />{STATE_TEXT[f.status]}{onChanged && stoppedFan(f) && <Button small onClick={() => void hide(f.name)}>{t("Скрыть")}</Button>}</span>
              </div>
              <div className={styles.value}><span className="num-tight">{formatNumber(f.value)}</span><span className="unit">{f.unit}</span></div>
              <div className={styles.trend}>
                <Sparkline series={h} width={164} height={28} />
                {st && st.min !== null && <span className={`${styles.range} num-tight`}>{t("{period}: {min} – {max}", { period: periodLabel, min: formatNumber(st.min, 0), max: formatNumber(st.max, 0) })}</span>}
              </div>
            </div>
            <div className={styles.scale}><RangeBar sensor={f} ticks large /></div>
          </article>
        );
      })}
    </div>
  );
}
