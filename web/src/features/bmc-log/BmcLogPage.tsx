import { useState } from "react";
import type { BmcLogView } from "@/shared/api/types";
import { formatDateTime } from "@/shared/format/dates";
import { Banner, DataState, PageHeader, Panel, StatusIcon, Table, ToggleGroup } from "@/shared/ui";
import { RefreshButton } from "@/shared/forms/RefreshButton";
import { apiGet } from "@/platform/api/client";
import { useApiData } from "@/platform/polling/useApiData";
import { filterLog, topIPs, type LogFilter } from "./filter";

export function BmcLogPage() {
  const log = useApiData<BmcLogView>("/api/bmc/log", { interval: 60_000 });
  const [filter, setFilter] = useState<LogFilter>("all");
  const items = log.data ? filterLog(log.data.items, filter) : [];
  const failed = log.data?.items.filter((e) => e.severity === "warn").length ?? 0;
  const top = log.data ? topIPs(log.data.items) : [];

  return (
    <>
      <PageHeader path="Журналы / Входы в BMC" title="Входы в BMC" />
      <Panel
        title="Кто входил в BMC"
        actions={
          <>
            <ToggleGroup
              label="Какие записи"
              value={filter}
              options={[{ value: "all", label: "Все" }, { value: "failed", label: `Неудачные${failed ? ` (${failed})` : ""}` }]}
              onChange={(v) => setFilter(v as LogFilter)}
            />
            <RefreshButton run={async () => { await apiGet("/api/bmc/log?fresh=1"); log.reload(); }} label="Забрать у BMC" />
          </>
        }
        footer={
          <span className="muted" style={{ fontSize: 12 }}>
            BMC держит журнал в памяти и стирает его при каждом перезапуске. Панель забирает его раз в 15 минут и перед
            перезапуском BMC и хранит у себя.
            {log.data?.syncedAt && <> Последний раз забран {formatDateTime(log.data.syncedAt)}.</>}
          </span>
        }
      >
        <DataState loading={log.loading} error={log.error} hasData={!!log.data} />
        {log.data?.error && (
          <div style={{ padding: "10px 14px" }}>
            <Banner tone="warn">Сейчас журнал у BMC не забран: {log.data.error}. Ниже — то, что панель сохранила раньше.</Banner>
          </div>
        )}
        {top.length > 0 && (
          <div className="muted" style={{ padding: "10px 14px 0", fontSize: 12 }}>
            Чаще всего входили с адресов: {top.map((t) => <span key={t.ip}><span className="mono">{t.ip}</span> ({t.count}) </span>)}
          </div>
        )}
        {log.data && (
          <Table>
            <thead><tr><th>Время</th><th>Как</th><th>Что</th><th>Адрес</th><th>Учётка</th></tr></thead>
            <tbody>
              {items.length === 0 && (
                <tr><td colSpan={5} className="muted">{filter === "failed" ? "Неудачных входов нет" : "Записей пока нет"}</td></tr>
              )}
              {items.map((e) => (
                <tr key={e.raw} title={e.raw}>
                  <td className="mono">{formatDateTime(e.time)}</td>
                  <td>{e.channel || "—"}</td>
                  <td>
                    <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                      {e.severity === "warn" && <StatusIcon status="warn" size={14} />}
                      {e.action}
                    </span>
                  </td>
                  <td className="mono">{e.ip || "—"}</td>
                  <td>{e.user || "—"}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
