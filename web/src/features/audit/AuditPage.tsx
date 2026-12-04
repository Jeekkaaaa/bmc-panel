import type { AuditRecord } from "@/shared/api/types";
import { formatDateTime } from "@/shared/format/dates";
import { auditActionText } from "@/shared/format/audit";
import { DataState, PageHeader, Panel, StatusIcon, Table } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";

function paramsText(raw: string): string {
  if (!raw || raw === "{}") return "—";
  try {
    const obj = JSON.parse(raw) as Record<string, unknown>;
    return Object.entries(obj).map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`).join(", ") || "—";
  } catch {
    return raw;
  }
}

export function AuditPage() {
  const { data, error, loading } = useApiData<AuditRecord[]>("/api/audit?limit=200", { interval: 30000 });
  return (
    <>
      <PageHeader path="Журналы / Действия в панели" title="Действия в панели" />
      <Panel title="Последние 200 действий">
        <DataState loading={loading} error={error} hasData={!!data} />
        {data && (
          <Table>
            <thead><tr><th>Время</th><th>Кто</th><th>Действие</th><th>Параметры</th><th>Результат</th></tr></thead>
            <tbody>
              {data.length === 0 && <tr><td colSpan={5} className="muted">Действий пока нет</td></tr>}
              {data.map((r) => (
                <tr key={r.id}>
                  <td className="mono">{formatDateTime(r.time)}</td>
                  <td>{r.user}</td>
                  <td>{auditActionText(r.action)}</td>
                  <td className="mono muted">{paramsText(r.params)}</td>
                  <td>
                    <span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}>
                      <StatusIcon status={r.ok ? "ok" : "crit"} size={14} />
                      {r.ok ? "Выполнено" : r.error || "Ошибка"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </>
  );
}
