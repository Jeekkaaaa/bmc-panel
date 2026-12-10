import type { HistoryPeriod, Sensor } from "@/shared/api/types";
import { LineChart } from "@/shared/chart/LineChart";
import { usualRange } from "@/shared/chart/series";
import { formatNumber } from "@/shared/format/numbers";
import { margin } from "@/shared/ui/scale";
import { useHistory } from "@/platform/polling/useHistory";
import styles from "./HistoryCharts.module.css";
import { t } from "./i18n";

export const PERIOD_SECONDS: Record<HistoryPeriod, number> = { "1h": 3600, "6h": 21600, "24h": 86400, "7d": 604800 };

const CPU = ["CPU1 Temp", "CPU2 Temp"];
const CPU_LABELS = { "CPU1 Temp": "CPU1", "CPU2 Temp": "CPU2" };
const POWER = ["CPU Power", "DIMM Power"];
const POWER_LABELS = { "CPU Power": t("Процессоры"), "DIMM Power": t("Память") };

interface Props { period: HistoryPeriod; sensors?: Sensor[]; sensorsError: string | null; sensorsLoading: boolean }

/** Большой график температуры процессоров и два малых справа: вентиляторы и мощность. */
export function HistoryCharts({ period, sensors, sensorsError, sensorsLoading }: Props) {
  // Вентиляторы — те же, что на «Охлаждении»: пустые разъёмы и скрытые не рисуем, номера не зашиты.
  const fans = (sensors ?? []).filter((s) => s.kind === "fan" && !s.hidden).map((s) => s.name);
  const fanLabels = Object.fromEntries(fans.map((n) => [n, n.replace(/^System /, "")]));
  const cpu = useHistory(CPU, period, 30000);
  // «Обычно» — по неделе истории, сколько её есть; меньше суток — полосы нет (usualRange).
  const week = useHistory(CPU, "7d", 10 * 60_000);
  const fan = useHistory(sensors ? fans : [], period, 30000);
  const power = useHistory(POWER, period, 30000);
  const usual = week.series ? usualRange(week.series) : null;

  const headroom = (sensors ?? []).filter((s) => CPU.includes(s.name)).map((s) => margin(s.thresholds, s.value)).filter((m): m is number => m !== null);
  const cpuSub = headroom.length ? t("°C, до порога предупреждения {n}", { n: formatNumber(Math.min(...headroom)) }) : "°C";
  const sec = PERIOD_SECONDS[period];
  const empty = (names: string[]) => names.map((name) => ({ name, unit: "", points: [] }));

  return (
    <div className={styles.row}>
      <div className={styles.big}>
        <LineChart large title={t("Температура процессоров")} subtitle={cpuSub} unit="°C" series={cpu.series ?? empty(CPU)} labels={CPU_LABELS} periodSeconds={sec} usual={usual} loading={cpu.loading} error={cpu.error} />
      </div>
      <div className={styles.stack}>
        <LineChart title={t("Вентиляторы")} subtitle={t("об/мин")} series={fan.series ?? empty(fans)} labels={fanLabels} periodSeconds={sec} loading={fan.loading || sensorsLoading} error={fan.error ?? sensorsError} />
        <LineChart title={t("Мощность")} subtitle={t("Вт")} series={power.series ?? empty(POWER)} labels={POWER_LABELS} plotted={1} periodSeconds={sec} loading={power.loading} error={power.error} />
      </div>
    </div>
  );
}
