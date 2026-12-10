import type { Sensor, Status } from "@/shared/api/types";
import { formatNumber, formatWithUnit } from "@/shared/format/numbers";
import { DataState, PageHeader, Qty, Section, type Fact } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { useHistory } from "@/platform/polling/useHistory";
import { usePanelState } from "@/platform/state/StateProvider";
import { FanCards } from "./FanCards";
import { ScaleLegend } from "./ScaleLegend";
import { closest, commonFanLimit, TEMP_GROUP_TITLE, tempGroup, type TempGroup } from "./sensorView";
import { HiddenNote, SensorTable } from "./SensorTable";
import { worstOf } from "./worst";
import { t } from "./i18n";

const TITLE: Record<Status, string> = {
  ok: t("Охлаждение в норме"),
  warn: t("Охлаждение: требует внимания"),
  crit: t("Охлаждение: авария"),
  off: t("Охлаждение: нет данных"),
};
const GROUPS: TempGroup[] = ["cpu", "memory", "board"];

export function CoolingPage() {
  const { state } = usePanelState();
  const { data, error, loading, reload } = useApiData<Sensor[]>("/api/sensors", { interval: 10000 });
  const mine = (data ?? []).filter((s) => s.kind === "fan" || s.kind === "temp");
  const shown = mine.filter((s) => !s.hidden);
  const fans = shown.filter((s) => s.kind === "fan");
  const temps = shown.filter((s) => s.kind === "temp");
  const hist = useHistory(data ? shown.map((s) => s.name) : [], "6h", 60000);
  const history = Object.fromEntries((hist.series ?? []).map((s) => [s.name, s]));

  const status = worstOf(state?.health, ["cooling", "temps"]);
  const near = closest(temps);
  const hot = temps.reduce<Sensor | null>((b, s) => (s.value !== null && (!b || (b.value ?? -Infinity) < s.value) ? s : b), null);
  const spinning = fans.filter((f) => (f.value ?? 0) > 0).length;
  const limit = commonFanLimit(fans);
  const facts: Fact[] = data ? [
    { label: t("Вентиляторы"), value: <Qty text={t("{n} в работе", { n: spinning })} /> },
    ...(hot ? [{ label: t("Самое тёплое"), value: <Qty text={formatWithUnit(hot.value, hot.unit)} />, title: hot.name }] : []),
    ...(near ? [{ label: t("Наименьший запас"), value: <Qty text={formatWithUnit(near.margin, near.sensor.unit)} />, title: near.sensor.name }] : []),
  ] : [];
  const lead = near
    ? t("Ближе всего к порогу {name}: {value}, до предупреждения {margin}.", { name: near.sensor.name, value: formatWithUnit(near.sensor.value, near.sensor.unit), margin: formatWithUnit(near.margin, near.sensor.unit) })
    : undefined;

  return (
    <>
      <PageHeader path={t("Сервер / Охлаждение")} title={status ? TITLE[status] : t("Охлаждение")} status={status ?? undefined} lead={lead} facts={facts} />
      <DataState loading={loading} error={error} hasData={!!data} />
      {data && (
        <>
          <Section title={t("Вентиляторы")} aside={limit !== null ? t("Авария, если обороты ниже {n}", { n: formatNumber(limit) }) : undefined}>
            <FanCards fans={fans} onChanged={reload} history={hist.series ? history : undefined} periodLabel={t("за 6 ч")} empty={t("Вентиляторов нет")} />
          </Section>
          <Section title={t("Температуры")} aside={<ScaleLegend />}>
            <SensorTable
              groups={GROUPS.map((g) => ({ title: TEMP_GROUP_TITLE[g], sensors: temps.filter((s) => tempGroup(s.name) === g) }))}
              empty={t("Датчиков температуры нет")}
              history={hist.series ? history : undefined}
              historyLabel={t("6 часов")}
            />
            <HiddenNote hidden={mine.filter((s) => s.hidden)} />
          </Section>
        </>
      )}
    </>
  );
}
