import { useState } from "react";
import type { BmcLogView } from "@/shared/api/types";
import { formatDateTime } from "@/shared/format/dates";
import { Banner, DataState, PageHeader, Panel, StatusIcon, Table, ToggleGroup } from "@/shared/ui";
import { RefreshButton } from "@/shared/forms/RefreshButton";
import { apiGet } from "@/platform/api/client";
import { useApiData } from "@/platform/polling/useApiData";
import { filterLog, topIPs, type LogFilter } from "./filter";
import { t } from "./i18n";

export function BmcLogPage() {
  const log = useApiData<BmcLogView>("/api/bmc/log", { interval: 60_000 });
  const [filter, setFilter] = useState<LogFilter>("all");
  const items = log.data ? filterLog(log.data.items, filter) : [];
  const failed = log.data?.items.filter((e) => e.severity === "warn").length ?? 0;
  const top = log.data ? topIPs(log.data.items) : [];

  return (
    <>
      <PageHeader path={`${t("Журналы")} / ${t("Входы в BMC")}`} title={t("Входы в BMC")} />
      <Panel
        title={t("Кто входил в BMC")}
        actions={
          <>
            <ToggleGroup
              label={t("Какие записи")}
              value={filter}
              options={[{ value: "all", label: t("Все") }, { value: "failed", label: failed ? t("Неудачные ({n})", { n: failed }) : t("Неудачные") }]}
              onChange={(v) => setFilter(v as LogFilter)}
            />
            <RefreshButton run={async () => { await apiGet("/api/bmc/log?fresh=1"); log.reload(); }} label={t("Забрать у BMC")} />
          </>
        }
        footer={
          <span className="muted" style={{ fontSize: 12 }}>
            {t("BMC держит журнал в памяти и стирает его при каждом перезапуске. Панель забирает его раз в 15 минут и перед перезапуском BMC и хранит у себя.")}
            {log.data?.syncedAt && <> {t("Последний раз забран {time}.", { time: formatDateTime(log.data.syncedAt) })}</>}
          </span>
        }
      >
        <DataState loading={log.loading} error={log.error} hasData={!!log.data} />
        {log.data?.error && (
          <div style={{ padding: "10px 14px" }}>
            <Banner tone="warn">{t("Сейчас журнал у BMC не забран: {error}. Ниже — то, что панель сохранила раньше.", { error: log.data.error })}</Banner>
          </div>
        )}
        {top.length > 0 && (
          <div className="muted" style={{ padding: "10px 14px 0", fontSize: 12 }}>
            {t("Чаще всего входили с адресов:")} {top.map((t) => <span key={t.ip}><span className="mono">{t.ip}</span> ({t.count}) </span>)}
          </div>
        )}
        {log.data && (
          <Table>
            <thead><tr><th>{t("Время")}</th><th>{t("Как")}</th><th>{t("Что")}</th><th>{t("Адрес")}</th><th>{t("Учётка")}</th></tr></thead>
            <tbody>
              {items.length === 0 && (
                <tr><td colSpan={5} className="muted">{filter === "failed" ? t("Неудачных входов нет") : t("Записей пока нет")}</td></tr>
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
