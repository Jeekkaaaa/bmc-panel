import type { BmcEvent } from "@/shared/api/types";
import { formatDateTime } from "@/shared/format/dates";
import { SEVERITY_TEXT } from "@/shared/format/status";
import styles from "./EventDetails.module.css";

export function EventDetails({ event }: { event: BmcEvent | undefined }) {
  if (!event) return <aside aria-label="Подробности" className={styles.aside}><span className="muted">Выберите запись в таблице</span></aside>;
  return (
    <aside aria-label="Подробности" className={styles.aside}>
      <span className={styles.title}>Запись {event.id}</span>
      <span className={styles.message}>{event.message}</span>
      <dl className={styles.kv}>
        <dt>Время</dt><dd className="mono">{event.time ? formatDateTime(event.time) : "до синхронизации часов"}</dd>
        <dt>Датчик</dt><dd className="mono">{event.sensor}</dd>
        <dt>Серьёзность</dt><dd>{SEVERITY_TEXT[event.severity]}</dd>
        <dt>Известная</dt><dd>{event.known ? "да, безвредная" : "нет"}</dd>
      </dl>
      {event.note && <div className={styles.note}>{event.note}</div>}
      <span className={styles.small}>Исходная запись</span>
      <code className={styles.code}>{event.original || "—"}</code>
    </aside>
  );
}
