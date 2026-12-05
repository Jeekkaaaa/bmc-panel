import type { Sensor } from "@/shared/api/types";
import { DataState, PageHeader, Panel } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { HiddenNote, SensorTable } from "./SensorTable";
import { t } from "./i18n";

export function CoolingPage() {
  const { data, error, loading, reload } = useApiData<Sensor[]>("/api/sensors", { interval: 10000 });
  const mine = (data ?? []).filter((s) => s.kind === "fan" || s.kind === "temp");
  const shown = mine.filter((s) => !s.hidden);
  return (
    <>
      <PageHeader path={t("Сервер / Охлаждение")} title={t("Охлаждение")} />
      <DataState loading={loading} error={error} hasData={!!data} />
      {data && (
        <>
          <Panel title={t("Вентиляторы")}>
            <SensorTable sensors={shown.filter((s) => s.kind === "fan")} empty={t("Вентиляторов нет")} onChanged={reload} />
          </Panel>
          <Panel title={t("Температуры")}>
            <SensorTable sensors={shown.filter((s) => s.kind === "temp")} empty={t("Датчиков температуры нет")} />
            <HiddenNote hidden={mine.filter((s) => s.hidden)} />
          </Panel>
        </>
      )}
    </>
  );
}
