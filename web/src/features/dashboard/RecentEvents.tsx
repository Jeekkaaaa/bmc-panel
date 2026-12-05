import { Link } from "react-router-dom";
import type { EventsResponse } from "@/shared/api/types";
import { ROUTES } from "@/shared/config/routes";
import { formatDateTime } from "@/shared/format/dates";
import { SEVERITY_TEXT, severityStatus } from "@/shared/format/status";
import { DataState, Panel, StatusIcon, Table } from "@/shared/ui";
import styles from "./RecentEvents.module.css";
import { t } from "./i18n";

interface Props { events?: EventsResponse; loading: boolean; error: string | null }

export function RecentEvents({ events, loading, error }: Props) {
  const last = events ? [...events.items].sort((a, b) => b.id - a.id).slice(0, 5) : [];
  return (
    <Panel
      title={t("Последние события")}
      actions={<Link to={ROUTES.events}>{events ? t("Журнал событий ({n})", { n: events.used }) : t("Журнал событий")}</Link>}
    >
      <DataState loading={loading} error={error} hasData={!!events} />
      {events && (
        <Table>
          <thead>
            <tr><th className={styles.sev}>{t("Серьёзность")}</th><th className={styles.time}>{t("Дата и время")}</th><th>{t("Сообщение")}</th><th>{t("Датчик")}</th></tr>
          </thead>
          <tbody>
            {last.length === 0 && <tr><td colSpan={4} className="muted">{t("Журнал пуст")}</td></tr>}
            {last.map((e) => (
              <tr key={e.id}>
                <td><span className={styles.sevCell}><StatusIcon status={severityStatus(e.severity)} size={14} />{SEVERITY_TEXT[e.severity]}</span></td>
                <td className="mono">{formatDateTime(e.time)}</td>
                <td>{e.message}</td>
                <td className="muted">{e.sensor}</td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Panel>
  );
}
