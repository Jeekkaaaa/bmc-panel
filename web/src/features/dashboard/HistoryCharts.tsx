import type { HistoryPeriod, HistoryResponse } from "@/shared/api/types";
import { LineChart } from "@/shared/chart/LineChart";
import { useApiData } from "@/platform/polling/useApiData";
import styles from "./HistoryCharts.module.css";
import { t } from "./i18n";

export const PERIOD_SECONDS: Record<HistoryPeriod, number> = { "1h": 3600, "6h": 21600, "24h": 86400, "7d": 604800 };

interface ChartDef { title: string; names: string[]; labels: Record<string, string>; floor?: number }

const CHARTS: ChartDef[] = [
  { title: t("Температура процессоров, °C"), names: ["CPU1 Temp", "CPU2 Temp"], labels: { "CPU1 Temp": "CPU1", "CPU2 Temp": "CPU2" } },
  { title: t("Вентиляторы, об/мин"), names: ["System Fan2", "System Fan3"], labels: { "System Fan2": "Fan2", "System Fan3": "Fan3" }, floor: 0 },
  { title: t("Мощность, Вт"), names: ["CPU Power", "DIMM Power"], labels: { "CPU Power": t("Процессоры"), "DIMM Power": t("Память") }, floor: 0 },
];

function Chart({ def, period }: { def: ChartDef; period: HistoryPeriod }) {
  const path = `/api/history?names=${def.names.map(encodeURIComponent).join(",")}&period=${period}`;
  const { data, error, loading } = useApiData<HistoryResponse>(path, { interval: 30000 });
  return (
    <LineChart
      title={def.title}
      series={data?.series ?? def.names.map((name) => ({ name, unit: "", points: [] }))}
      labels={def.labels}
      floor={def.floor}
      periodSeconds={PERIOD_SECONDS[period]}
      loading={loading}
      error={error}
    />
  );
}

export function HistoryCharts({ period }: { period: HistoryPeriod }) {
  return (
    <div className={styles.grid}>
      {CHARTS.map((c) => <Chart key={c.title} def={c} period={period} />)}
    </div>
  );
}
