import { Link } from "react-router-dom";
import type { EventsResponse } from "@/shared/api/types";
import { ROUTES } from "@/shared/config/routes";
import { formatDateTime } from "@/shared/format/dates";
import { flapSummary, groupFlaps } from "@/shared/format/eventGroups";
import { SEVERITY_TEXT, severityStatus } from "@/shared/format/status";
import { DataState, StatusIcon } from "@/shared/ui";
import styles from "./RecentEvents.module.css";
import { t } from "./i18n";

interface Props { events?: EventsResponse; loading: boolean; error: string | null }

/** Шесть последних записей журнала BMC; повторы у порога склеены в одну строку. */
export function RecentEvents({ events, loading, error }: Props) {
  const last = events ? groupFlaps([...events.items].sort((a, b) => b.id - a.id)).slice(0, 6) : [];
  return (
    <section className={styles.card} aria-labelledby="recent-events">
      <div className={styles.head}>
        <h3 id="recent-events" className={styles.title}>{t("Последние события")}</h3>
        <Link to={ROUTES.events} className={styles.link}>
          {events ? t("Журнал событий, {n}", { n: events.used }) : t("Журнал событий")}
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M2 6h8M7 3l3 3-3 3" /></svg>
        </Link>
      </div>
      <DataState loading={loading} error={error} hasData={!!events} />
      {events && (
        <ul className={styles.list}>
          {last.length === 0 && <li className={styles.empty}>{t("Журнал пуст")}</li>}
          {last.map((r) => {
            // Склеенные повторы — одной строкой: последняя запись и сколько раз повторилось.
            const e = r.kind === "event" ? r.event : r.newest;
            return (
              <li key={r.kind === "event" ? e.id : r.key} className={`${styles.row} ${styles[e.severity] ?? ""}`}>
                <span className={`${styles.time} mono`}>{formatDateTime(e.time)}</span>
                <span className={styles.sev}><StatusIcon status={severityStatus(e.severity)} size={14} />{SEVERITY_TEXT[e.severity]}</span>
                <span className={styles.msg}>
                  <span className={styles.msgText} title={e.message}>{e.message}</span>
                  {r.kind === "flap" && <em title={flapSummary(r)}>{t("×{n}", { n: r.alarms })}</em>}
                  {r.kind === "event" && e.known && <em>{t("известная")}</em>}
                </span>
                <span className={styles.sensor}>{e.sensor}</span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
