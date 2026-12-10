import type { Disk, Inventory } from "@/shared/api/types";
import { hex4 } from "@/shared/format/numbers";
import { DataState, PageHeader, Panel, Qty, Table, type Fact } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { usePanelState } from "@/platform/state/StateProvider";
import { healthLead, sectionTitle } from "./sectionTitle";
import { worstOf } from "./worst";
import { InventoryRefresh } from "./InventoryRefresh";
import { t } from "./i18n";

/** Отсеки 1..N: недостающие номера показываем пустыми. */
function bays(disks: Disk[]): Array<Disk | number> {
  const max = Math.max(0, ...disks.map((d) => d.bay));
  return Array.from({ length: max }, (_, i) => disks.find((d) => d.bay === i + 1) ?? i + 1);
}

export function StoragePage() {
  const { data, error, loading, reload } = useApiData<Inventory>("/api/inventory");
  const { state } = usePanelState();
  const status = worstOf(state?.health, ["disks"]);
  const facts: Fact[] = data ? [
    { label: t("Отсеки"), value: <Qty text={t("{used} из {all}", { used: data.disks.filter((d) => d.present).length, all: bays(data.disks).length })} /> },
    { label: t("Устройства PCIe"), value: <Qty text={String(data.pcie.filter((p) => p.present).length)} /> },
  ] : [];
  return (
    <>
      <PageHeader
        path={t("Сервер / Хранилище")}
        title={sectionTitle(t("Хранилище"), status)}
        status={status ?? undefined}
        lead={healthLead(state?.health, ["disks"])}
        facts={facts}
        actions={<InventoryRefresh readAt={data?.readAt} onDone={reload} />}
      />
      <DataState loading={loading} error={error} hasData={!!data} />
      {data && (
        <>
          <Panel title={t("Отсеки дисков")}>
            <Table>
              <thead><tr><th>{t("Отсек")}</th><th>{t("Состояние")}</th><th>{t("Модель")}</th><th>{t("Серийный номер")}</th></tr></thead>
              <tbody>
                {bays(data.disks).map((b) => typeof b === "number" ? (
                  <tr key={b}><td>{b}</td><td className="muted">{t("Пусто")}</td><td>—</td><td>—</td></tr>
                ) : (
                  <tr key={b.bay}>
                    <td>{b.bay}</td>
                    <td>{b.present ? t("Занят") : <span className="muted">{t("Пусто")}</span>}</td>
                    <td>{b.present ? [b.vendor, b.model].filter(Boolean).join(" ") : "—"}</td>
                    <td className="mono">{b.present ? b.serial || "—" : "—"}</td>
                  </tr>
                ))}
                {data.disks.length === 0 && <tr><td colSpan={4} className="muted">{t("Нет данных об отсеках")}</td></tr>}
              </tbody>
            </Table>
          </Panel>
          <Panel title={t("Устройства PCIe")}>
            <Table>
              <thead><tr><th>{t("Слот")}</th><th>{t("Состояние")}</th><th>{t("Устройство")}</th><th>vendor:device</th></tr></thead>
              <tbody>
                {data.pcie.map((p) => (
                  <tr key={p.slot}>
                    <td>{p.slot}</td>
                    <td>{p.present ? t("Установлено") : <span className="muted">{t("Пусто")}</span>}</td>
                    <td>{p.present ? p.name || "—" : "—"}</td>
                    <td className="mono">{p.present ? `${hex4(p.vendorId)}:${hex4(p.deviceId)}` : "—"}</td>
                  </tr>
                ))}
                {data.pcie.length === 0 && <tr><td colSpan={4} className="muted">{t("Нет данных об устройствах")}</td></tr>}
              </tbody>
            </Table>
          </Panel>
        </>
      )}
    </>
  );
}
