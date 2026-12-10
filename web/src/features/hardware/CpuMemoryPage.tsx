import type { Inventory, Sensor } from "@/shared/api/types";
import { formatNumber, formatWithUnit } from "@/shared/format/numbers";
import { DataState, PageHeader, Panel, Qty, Table, type Fact } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { usePanelState } from "@/platform/state/StateProvider";
import { healthLead, sectionTitle } from "./sectionTitle";
import { worstOf } from "./worst";
import { InventoryRefresh } from "./InventoryRefresh";
import { MemoryMap } from "./MemoryMap";
import { t } from "./i18n";

export function CpuMemoryPage() {
  const inv = useApiData<Inventory>("/api/inventory");
  const sensors = useApiData<Sensor[]>("/api/sensors", { interval: 10000 });
  const temp = (socket: number) => sensors.data?.find((s) => s.name === `CPU${socket} Temp`);
  const { state } = usePanelState();
  const status = worstOf(state?.health, ["cpu", "memory"]);
  const cpus = inv.data?.cpus.filter((c) => c.present) ?? [];
  const dimms = inv.data?.dimms.filter((d) => d.present) ?? [];
  const facts: Fact[] = inv.data ? [
    { label: t("Процессоры"), value: <Qty text={String(cpus.length)} /> },
    { label: t("Модули памяти"), value: <Qty text={String(dimms.length)} /> },
    { label: t("Память"), value: <Qty text={t("{n} ГБ", { n: formatNumber(dimms.reduce((s, d) => s + d.sizeGb, 0)) })} /> },
  ] : [];
  return (
    <>
      <PageHeader
        path={t("Сервер / Процессоры и память")}
        title={sectionTitle(t("Процессоры и память"), status)}
        status={status ?? undefined}
        lead={healthLead(state?.health, ["cpu", "memory"])}
        facts={facts}
        actions={<InventoryRefresh readAt={inv.data?.readAt} onDone={inv.reload} />}
      />
      <DataState loading={inv.loading} error={inv.error} hasData={!!inv.data} />
      {inv.data && (
        <>
          <Panel title={t("Процессоры")}>
            <Table>
              <thead><tr><th>{t("Сокет")}</th><th>{t("Состояние")}</th><th>{t("Модель")}</th><th>{t("Частота")}</th><th>{t("Температура")}</th></tr></thead>
              <tbody>
                {inv.data.cpus.map((c) => {
                  const tp = temp(c.socket);
                  return (
                    <tr key={c.socket}>
                      <td>CPU{c.socket}</td>
                      <td>{c.present ? t("Установлен") : <span className="muted">{t("Пусто")}</span>}</td>
                      <td>{c.present ? c.model : "—"}</td>
                      <td>{c.present ? t("{n} ГГц", { n: formatNumber(c.mhz / 1000) }) : "—"}</td>
                      <td className="mono" style={{ color: tp?.status === "crit" ? "var(--crit)" : tp?.status === "warn" ? "var(--warn)" : undefined }}>
                        {tp ? formatWithUnit(tp.value, tp.unit) : "—"}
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
