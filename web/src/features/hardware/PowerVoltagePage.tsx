import type { ReactNode } from "react";
import type { Sensor } from "@/shared/api/types";
import { formatInt, formatUptimeHours } from "@/shared/format/numbers";
import { DataState, PageHeader, Panel, StatusIcon, Table } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { usePanelState } from "@/platform/state/StateProvider";
import { powerCause } from "./powerCause";
import { HiddenNote, SensorTable } from "./SensorTable";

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
  const on = state?.chassis.powerOn;
  const ch = state?.chassis;

  return (
    <>
      <PageHeader path="Система / Питание и напряжения" title="Питание и напряжения" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: 14, alignItems: "start" }}>
        <Panel title="Состояние питания">
          <Table kv>
            <tbody>
              <tr><td>Питание</td><td><span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><StatusIcon status={on ? "ok" : "off"} size={14} />{on === undefined ? "…" : on ? "Включено" : "Выключено"}</span></td></tr>
              <tr><td>Последняя причина</td><td>{ch ? powerCause(ch.lastEvent) : "…"}</td></tr>
              <tr><td>Сбой блока питания</td><td>{ch ? (ch.powerFault ? "Да" : "Нет") : "…"}</td></tr>
              <tr><td>Наработка</td><td>{ch ? `${formatUptimeHours(ch.powerOnHours)} (${formatInt(ch.powerOnHours)}\u00a0ч)` : "…"}</td></tr>
            </tbody>
          </Table>
        </Panel>
        {policy}
      </div>
      {actions}
      <DataState loading={loading} error={error} hasData={!!data} />
      {data && (
        <>
          <Panel title="Мощности">
            <SensorTable sensors={shown.filter((s) => s.kind === "power")} empty="Датчиков мощности нет" />
          </Panel>
          <Panel title="Напряжения и токи">
            <SensorTable sensors={shown.filter((s) => s.kind === "volt" || s.kind === "current")} empty="Датчиков напряжения нет" />
            <HiddenNote hidden={mine.filter((s) => s.hidden)} />
          </Panel>
        </>
      )}
    </>
  );
}
