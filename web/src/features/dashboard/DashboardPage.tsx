import { useState } from "react";
import type { EventsResponse, HistoryPeriod, Inventory, NetworkInfo } from "@/shared/api/types";
import { PageHeader, ToggleGroup } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { usePanelState } from "@/platform/state/StateProvider";
import { ConsoleBlock } from "./ConsoleBlock";
import { HealthGrid } from "./HealthGrid";
import { HistoryCharts } from "./HistoryCharts";
import { RecentEvents } from "./RecentEvents";
import { ServerInfo } from "./ServerInfo";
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
  const [period, setPeriod] = useState<HistoryPeriod>("6h");
  const inventory = useApiData<Inventory>("/api/inventory");
  const network = useApiData<NetworkInfo>("/api/network/lan");
  const events = useApiData<EventsResponse>("/api/events", { interval: 30000 });

  return (
    <>
      <PageHeader
        path={t("Сервер / Обзор")}
        title={t("Обзор")}
        actions={<ToggleGroup label={t("Период графиков")} value={period} options={PERIODS} onChange={setPeriod} />}
      />
      <HealthGrid items={state?.health} />
      <div className={styles.row}>
        <ServerInfo
          inventory={inventory.data}
          network={network.data}
          powerOnHours={state?.chassis.powerOnHours}
          error={inventory.error ?? network.error}
        />
        <ConsoleBlock />
      </div>
      <HistoryCharts period={period} />
      <RecentEvents events={events.data} loading={events.loading} error={events.error} />
    </>
  );
}
