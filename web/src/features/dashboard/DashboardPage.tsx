import { useState } from "react";
import type { EventsResponse, HistoryPeriod, Inventory, NetworkInfo, Sensor } from "@/shared/api/types";
import { formatUptimeHours, formatWithUnit } from "@/shared/format/numbers";
import { STATUS_TEXT } from "@/shared/format/status";
import { PageHeader, Qty, Section, ToggleGroup, type Fact } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { usePanelState } from "@/platform/state/StateProvider";
import { useSession } from "@/platform/session/SessionProvider";
import { ConsoleBlock } from "./ConsoleBlock";
import { HealthGrid } from "./HealthGrid";
import { HistoryCharts } from "./HistoryCharts";
import { RecentEvents } from "./RecentEvents";
import { ServerInfo } from "./ServerInfo";
import { leadText, warmest } from "./summary";
import styles from "./DashboardPage.module.css";
import { t } from "./i18n";

const PERIODS: Array<{ value: HistoryPeriod; label: string }> = [
  { value: "1h", label: t("1 час") },
  { value: "6h", label: t("6 часов") },
  { value: "24h", label: t("24 часа") },
  { value: "7d", label: t("7 дней") },
];

export function DashboardPage() {
  const { state } = usePanelState();
  const { serverName } = useSession();
  const [period, setPeriod] = useState<HistoryPeriod>("6h");
  const inventory = useApiData<Inventory>("/api/inventory");
  const network = useApiData<NetworkInfo>("/api/network/lan");
  const events = useApiData<EventsResponse>("/api/events", { interval: 30000 });
  const sensors = useApiData<Sensor[]>("/api/sensors", { interval: 30000 });

  const hot = warmest(sensors.data);
  const cpuPower = sensors.data?.find((s) => s.name === "CPU Power" && s.value !== null);
  const facts: Fact[] = [];
  if (state) {
    facts.push({ label: t("Питание"), value: state.chassis.powerOn ? t("Включено") : t("Выключено") });
    facts.push({ label: t("Наработка"), value: <Qty text={formatUptimeHours(state.chassis.powerOnHours)} /> });
  }
  if (cpuPower) facts.push({ label: t("Мощность процессоров"), value: <Qty text={formatWithUnit(cpuPower.value, cpuPower.unit)} /> });
  if (hot) facts.push({ label: t("Самое тёплое"), value: <Qty text={formatWithUnit(hot.value, hot.unit)} />, title: hot.name });

  const product = inventory.data ? inventory.data.board || inventory.data.product : undefined;
  const overall = state?.overall ?? "off";
  return (
    <>
      <PageHeader
        path={[serverName, product].filter(Boolean).join(" / ")}
        title={state ? STATUS_TEXT[overall] : t("Загрузка…")}
        status={state ? overall : undefined}
        lead={leadText(state?.health)}
        facts={facts}
      />
      <HealthGrid items={state?.health} />
      <Section title={t("Показатели")} aside={<ToggleGroup label={t("Период графиков")} value={period} options={PERIODS} onChange={setPeriod} />}>
        <HistoryCharts period={period} sensors={sensors.data} sensorsError={sensors.error} sensorsLoading={sensors.loading} />
      </Section>
      <div className={styles.low}>
        <RecentEvents events={events.data} loading={events.loading} error={events.error} />
        <aside className={styles.ref}>
          <ServerInfo inventory={inventory.data} network={network.data} error={inventory.error ?? network.error} />
          <ConsoleBlock />
        </aside>
      </div>
    </>
  );
}
