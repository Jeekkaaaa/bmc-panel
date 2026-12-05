import type { HistoryPeriod, HistoryResponse, Sensor } from "@/shared/api/types";
import { LineChart } from "@/shared/chart/LineChart";
import { useApiData } from "@/platform/polling/useApiData";
import styles from "./HistoryCharts.module.css";
import { t } from "./i18n";

export const PERIOD_SECONDS: Record<HistoryPeriod, number> = { "1h": 3600, "6h": 21600, "24h": 86400, "7d": 604800 };

interface ChartDef { title: string; names: string[]; labels: Record<string, string>; floor?: number }

const CHARTS: ChartDef[] = [
  { title: t("Температура процессоров, °C"), names: ["CPU1 Temp", "CPU2 Temp"], labels: { "CPU1 Temp": "CPU1", "CPU2 Temp": "CPU2" } },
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

const FANS_TITLE = t("Вентиляторы, об/мин");

/** Вентиляторы — те же, что видны на «Охлаждении»: пустые разъёмы и скрытые не рисуем, номера не зашиты. */
function fanChart(sensors: Sensor[]): ChartDef {
  const names = sensors.filter((s) => s.kind === "fan" && !s.hidden).map((s) => s.name);
  const labels = Object.fromEntries(names.map((n) => [n, n.replace(/^System /, "")]));
  return { title: FANS_TITLE, names, labels, floor: 0 };
}

export function HistoryCharts({ period }: { period: HistoryPeriod }) {
  const sensors = useApiData<Sensor[]>("/api/sensors", { interval: 60000 });
  const fanDef = sensors.data ? fanChart(sensors.data) : null;
  const fans = fanDef && fanDef.names.length > 0 ? fanDef : null;
  const charts = [CHARTS[0], fans, CHARTS[1]];
  return (
    <div className={styles.grid}>
      {charts.map((c, i) =>
        c ? <Chart key={c.title + c.names.join()} def={c} period={period} /> : (
          <LineChart key={i} title={FANS_TITLE} series={[]} labels={{}} floor={0} periodSeconds={PERIOD_SECONDS[period]} loading={sensors.loading} error={sensors.error} />
        ),
      )}
    </div>
  );
}
