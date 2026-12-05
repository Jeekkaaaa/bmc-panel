import type { BmcEvent, EventSeverity } from "@/shared/api/types";
import { SEVERITY_TEXT } from "@/shared/format/status";
import { countBySeverity, type EventFilter, type SeverityFilter } from "./filters";
import styles from "./EventToolbar.module.css";
import { t } from "./i18n";

interface Props { items: BmcEvent[]; filter: EventFilter; onChange: (f: EventFilter) => void }

const ORDER: SeverityFilter[] = ["all", "crit", "warn", "info", "ok"];

export function EventToolbar({ items, filter, onChange }: Props) {
  const counts = countBySeverity(items);
  return (
    <div className={styles.bar}>
      <div role="group" aria-label={t("Серьёзность")} className={styles.chips}>
        {ORDER.map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={filter.severity === s}
            className={filter.severity === s ? styles.on : styles.chip}
            onClick={() => onChange({ ...filter, severity: s })}
          >
            {s === "all" ? t("Все") : SEVERITY_TEXT[s as EventSeverity]} <span className={styles.count}>{counts[s]}</span>
          </button>
        ))}
      </div>
      <input
        type="search"
        aria-label={t("Поиск по журналу")}
        placeholder={t("Поиск")}
        value={filter.query}
        onChange={(e) => onChange({ ...filter, query: e.target.value })}
        className={styles.search}
      />
      <label className={styles.check}>
        <input type="checkbox" checked={filter.hideKnown} onChange={(e) => onChange({ ...filter, hideKnown: e.target.checked })} />
        {t("скрыть известные")}
      </label>
    </div>
  );
}
