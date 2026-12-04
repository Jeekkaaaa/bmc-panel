import type { Inventory, Sensor } from "@/shared/api/types";
import { formatNumber, formatWithUnit } from "@/shared/format/numbers";
import { DataState, PageHeader, Panel, Table } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { InventoryRefresh } from "./InventoryRefresh";
import { MemoryMap } from "./MemoryMap";

export function CpuMemoryPage() {
  const inv = useApiData<Inventory>("/api/inventory");
  const sensors = useApiData<Sensor[]>("/api/sensors", { interval: 10000 });
  const temp = (socket: number) => sensors.data?.find((s) => s.name === `CPU${socket} Temp`);
  return (
    <>
      <PageHeader path="Система / Процессоры и память" title="Процессоры и память" actions={<InventoryRefresh readAt={inv.data?.readAt} onDone={inv.reload} />} />
      <DataState loading={inv.loading} error={inv.error} hasData={!!inv.data} />
      {inv.data && (
        <>
          <Panel title="Процессоры">
            <Table>
              <thead><tr><th>Сокет</th><th>Состояние</th><th>Модель</th><th>Частота</th><th>Температура</th></tr></thead>
              <tbody>
                {inv.data.cpus.map((c) => {
                  const t = temp(c.socket);
                  return (
                    <tr key={c.socket}>
                      <td>CPU{c.socket}</td>
                      <td>{c.present ? "Установлен" : <span className="muted">Пусто</span>}</td>
                      <td>{c.present ? c.model : "—"}</td>
                      <td>{c.present ? `${formatNumber(c.mhz / 1000)}\u00a0ГГц` : "—"}</td>
                      <td className="mono" style={{ color: t?.status === "crit" ? "var(--crit)" : t?.status === "warn" ? "var(--warn)" : undefined }}>
                        {t ? formatWithUnit(t.value, t.unit) : "—"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          </Panel>
          <MemoryMap dimms={inv.data.dimms} sockets={inv.data.cpus.map((c) => c.socket)} />
        </>
      )}
    </>
  );
}
