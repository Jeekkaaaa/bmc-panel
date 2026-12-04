import { useState } from "react";
import type { Sensor } from "@/shared/api/types";
import { DataState, Panel, Table } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { SensorRow } from "./SensorRow";
import { THRESHOLD_KEYS } from "./thresholdsForm";

export function SensorsPage() {
  const { data, error, loading, reload } = useApiData<Sensor[]>("/api/sensors");
  const [showHidden, setShowHidden] = useState(false);
  const shown = (data ?? []).filter((s) => showHidden || !s.hidden);
  const hiddenCount = (data ?? []).filter((s) => s.hidden).length;

  return (
    <Panel
      title="Датчики и пороги"
      actions={
        <label style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
          <input type="checkbox" checked={showHidden} onChange={(e) => setShowHidden(e.target.checked)} />
          показать скрытые{hiddenCount ? ` (${hiddenCount})` : ""}
        </label>
      }
      footer={<span className="muted" style={{ fontSize: 12 }}>Пороги хранятся в BMC. Пустое поле — порог не задан. «Скрыть» убирает датчик из панели, BMC от этого не меняется.</span>}
    >
      <DataState loading={loading} error={error} hasData={!!data} />
      {data && (
        <Table>
          <thead>
            <tr>
              <th>Датчик</th><th>Сейчас</th>
              {THRESHOLD_KEYS.map((k) => <th key={k.key} title={k.label}>{SHORT[k.key]}</th>)}
              <th>В панели</th><th></th>
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => <SensorRow key={s.name} sensor={s} onChanged={reload} />)}
            {shown.length === 0 && <tr><td colSpan={10} className="muted">Нет датчиков</td></tr>}
          </tbody>
        </Table>
      )}
    </Panel>
  );
}

const SHORT = { lnr: "Ниж. неуст.", lc: "Ниж. крит.", lnc: "Ниж. пред.", unc: "Верх. пред.", uc: "Верх. крит.", unr: "Верх. неуст." } as const;
