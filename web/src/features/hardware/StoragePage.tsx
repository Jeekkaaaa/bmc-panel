import type { Disk, Inventory } from "@/shared/api/types";
import { hex4 } from "@/shared/format/numbers";
import { DataState, PageHeader, Panel, Table } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { InventoryRefresh } from "./InventoryRefresh";

/** Отсеки 1..N: недостающие номера показываем пустыми. */
function bays(disks: Disk[]): Array<Disk | number> {
  const max = Math.max(0, ...disks.map((d) => d.bay));
  return Array.from({ length: max }, (_, i) => disks.find((d) => d.bay === i + 1) ?? i + 1);
}

export function StoragePage() {
  const { data, error, loading, reload } = useApiData<Inventory>("/api/inventory");
  return (
    <>
      <PageHeader path="Система / Хранилище" title="Хранилище" actions={<InventoryRefresh readAt={data?.readAt} onDone={reload} />} />
      <DataState loading={loading} error={error} hasData={!!data} />
      {data && (
        <>
          <Panel title="Отсеки дисков">
            <Table>
              <thead><tr><th>Отсек</th><th>Состояние</th><th>Модель</th><th>Серийный номер</th></tr></thead>
              <tbody>
                {bays(data.disks).map((b) => typeof b === "number" ? (
                  <tr key={b}><td>{b}</td><td className="muted">Пусто</td><td>—</td><td>—</td></tr>
                ) : (
                  <tr key={b.bay}>
                    <td>{b.bay}</td>
                    <td>{b.present ? "Занят" : <span className="muted">Пусто</span>}</td>
                    <td>{b.present ? [b.vendor, b.model].filter(Boolean).join(" ") : "—"}</td>
                    <td className="mono">{b.present ? b.serial || "—" : "—"}</td>
                  </tr>
                ))}
                {data.disks.length === 0 && <tr><td colSpan={4} className="muted">Нет данных об отсеках</td></tr>}
              </tbody>
            </Table>
          </Panel>
          <Panel title="Устройства PCIe">
            <Table>
              <thead><tr><th>Слот</th><th>Состояние</th><th>Устройство</th><th>vendor:device</th></tr></thead>
              <tbody>
                {data.pcie.map((p) => (
                  <tr key={p.slot}>
                    <td>{p.slot}</td>
                    <td>{p.present ? "Установлено" : <span className="muted">Пусто</span>}</td>
                    <td>{p.present ? p.name || "—" : "—"}</td>
                    <td className="mono">{p.present ? `${hex4(p.vendorId)}:${hex4(p.deviceId)}` : "—"}</td>
                  </tr>
                ))}
                {data.pcie.length === 0 && <tr><td colSpan={4} className="muted">Нет данных об устройствах</td></tr>}
              </tbody>
            </Table>
          </Panel>
        </>
      )}
    </>
  );
}
