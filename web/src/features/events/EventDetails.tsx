import type { BmcEvent } from "@/shared/api/types";
import { formatDateTime } from "@/shared/format/dates";
import { SEVERITY_TEXT } from "@/shared/format/status";
import styles from "./EventDetails.module.css";
import { t } from "./i18n";

export function EventDetails({ event }: { event: BmcEvent | undefined }) {
  if (!event) return <aside aria-label={t("Подробности")} className={styles.aside}><span className="muted">{t("Выберите запись в таблице")}</span></aside>;
  return (
    <aside aria-label={t("Подробности")} className={styles.aside}>
      <span className={styles.title}>{t("Запись {id}", { id: event.id })}</span>
      <span className={styles.message}>{event.message}</span>
      <dl className={styles.kv}>
        <dt>{t("Время")}</dt><dd className="mono">{event.time ? formatDateTime(event.time) : t("до синхронизации часов")}</dd>
        <dt>{t("Датчик")}</dt><dd className="mono">{event.sensor}</dd>
        <dt>{t("Серьёзность")}</dt><dd>{SEVERITY_TEXT[event.severity]}</dd>
        <dt>{t("Известная")}</dt><dd>{event.known ? t("да, безвредная") : t("нет")}</dd>
      </dl>
      {event.note && <div className={styles.note}>{event.note}</div>}
      <span className={styles.small}>{t("Исходная запись")}</span>
      <code className={styles.code}>{event.original || "—"}</code>
    </aside>
  );
}
