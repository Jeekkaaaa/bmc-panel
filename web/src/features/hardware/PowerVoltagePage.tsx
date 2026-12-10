import type { ReactNode } from "react";
import type { Sensor } from "@/shared/api/types";
import { formatInt, formatUptimeHours, formatWithUnit } from "@/shared/format/numbers";
import { DataState, PageHeader, Panel, Qty, Section, StatusIcon, Table, type Fact } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { useHistory } from "@/platform/polling/useHistory";
import { usePanelState } from "@/platform/state/StateProvider";
import { powerCause } from "./powerCause";
import { ScaleLegend } from "./ScaleLegend";
import { healthLead } from "./sectionTitle";
import { HiddenNote, SensorTable } from "./SensorTable";
import { worstOf } from "./worst";
import styles from "./PowerVoltagePage.module.css";
import { t } from "./i18n";

interface Props {
  /** Меню действий с питанием — собирается в app из features/power */
  actions: ReactNode;
  /** Выбор политики после пропадания питания — собирается в app из features/settings */
  policy: ReactNode;
}

export function PowerVoltagePage({ actions, policy }: Props) {
  const { state } = usePanelState();
  const { data, error, loading } = useApiData<Sensor[]>("/api/sensors", { interval: 10000 });
  const mine = (data ?? []).filter((s) => s.kind === "power" || s.kind === "volt" || s.kind === "current");
  const shown = mine.filter((s) => !s.hidden);
  const hist = useHistory(data ? shown.map((s) => s.name) : [], "6h", 60000);
  const history = hist.series ? Object.fromEntries(hist.series.map((s) => [s.name, s])) : undefined;
  const on = state?.chassis.powerOn;
  const ch = state?.chassis;
  const status = worstOf(state?.health, ["voltages", "psu"]);
  const cpuPower = shown.find((s) => s.name === "CPU Power" && s.value !== null);
  const facts: Fact[] = [
    ...(ch ? [{ label: t("Наработка"), value: <Qty text={formatUptimeHours(ch.powerOnHours)} /> }] : []),
    ...(cpuPower ? [{ label: t("Мощность процессоров"), value: <Qty text={formatWithUnit(cpuPower.value, cpuPower.unit)} /> }] : []),
  ];

  return (
    <>
      <PageHeader
        path={t("Сервер / Питание")}
        title={on === undefined ? t("Питание") : on ? t("Питание включено") : t("Питание выключено")}
        status={status ?? undefined}
        lead={healthLead(state?.health, ["voltages", "psu"])}
        facts={facts}
      />
      <div className={styles.top}>
        <Panel title={t("Состояние питания")}>
          <Table kv>
            <tbody>
              <tr><td>{t("Питание")}</td><td><span className={styles.on}><StatusIcon status={on ? "ok" : "off"} size={14} />{on === undefined ? "…" : on ? t("Включено") : t("Выключено")}</span></td></tr>
              <tr><td>{t("Последняя причина")}</td><td>{ch ? powerCause(ch.lastEvent) : "…"}</td></tr>
              <tr><td>{t("Сбой блока питания")}</td><td>{ch ? (ch.powerFault ? t("Да") : t("Нет")) : "…"}</td></tr>
              <tr><td>{t("Наработка")}</td><td>{ch ? t("{uptime} ({hours} ч)", { uptime: formatUptimeHours(ch.powerOnHours), hours: formatInt(ch.powerOnHours) }) : "…"}</td></tr>
            </tbody>
          </Table>
        </Panel>
        {policy}
      </div>
      {actions}
      <DataState loading={loading} error={error} hasData={!!data} />
      {data && (
        <>
          <Section title={t("Мощности")}>
            <SensorTable sensors={shown.filter((s) => s.kind === "power")} empty={t("Датчиков мощности нет")} history={history} historyLabel={t("6 часов")} />
          </Section>
          <Section title={t("Напряжения и токи")} aside={<ScaleLegend />}>
            <SensorTable sensors={shown.filter((s) => s.kind === "volt" || s.kind === "current")} empty={t("Датчиков напряжения нет")} history={history} historyLabel={t("6 часов")} />
            <HiddenNote hidden={mine.filter((s) => s.hidden)} />
          </Section>
        </>
      )}
    </>
  );
}
