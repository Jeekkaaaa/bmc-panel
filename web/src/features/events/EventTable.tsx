import { Fragment, useState } from "react";
import type { BmcEvent } from "@/shared/api/types";
import { formatDateTime } from "@/shared/format/dates";
import { flapIds, flapSummary, groupFlaps } from "@/shared/format/eventGroups";
import { SEVERITY_TEXT, severityStatus } from "@/shared/format/status";
import { StatusIcon, Table, tableStyles } from "@/shared/ui";
import styles from "./EventTable.module.css";
import { t } from "./i18n";

interface Props { items: BmcEvent[]; selectedId: number | undefined; onSelect: (id: number) => void }

export function EventTable({ items, selectedId, onSelect }: Props) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (key: string) => setOpen((s) => { const n = new Set(s); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  const rows = groupFlaps(items);

  const eventRow = (e: BmcEvent, nested = false) => (
    <tr
      key={e.id}
      className={[e.id === selectedId ? tableStyles.selected : "", nested ? styles.nested : ""].join(" ")}
      tabIndex={0}
      aria-selected={e.id === selectedId}
      onClick={() => onSelect(e.id)}
      onKeyDown={(k) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); onSelect(e.id); } }}
    >
      <td className="mono muted">{e.id}</td>
      <td><span className={styles.sevCell}><StatusIcon status={severityStatus(e.severity)} size={14} />{SEVERITY_TEXT[e.severity]}</span></td>
      <td className="mono">{e.time ? formatDateTime(e.time) : "—"}</td>
      <td>{e.message}{e.known && <span className={styles.known}> · {t("известная")}</span>}</td>
      <td className="muted">{e.sensor}</td>
    </tr>
  );

  return (
    <Table clickable style={{ alignSelf: "start" }}>
      <thead>
        <tr><th className={styles.id}>{t("№")}</th><th className={styles.sev}>{t("Серьёзность")}</th><th className={styles.time}>{t("Дата и время")}</th><th>{t("Сообщение")}</th><th>{t("Датчик")}</th></tr>
      </thead>
      <tbody>
        {rows.length === 0 && <tr><td colSpan={5} className="muted">{t("Нет записей по этим условиям")}</td></tr>}
        {rows.map((r) => {
          if (r.kind === "event") return eventRow(r.event);
          const last = r.newest;
          const expanded = open.has(r.key);
          const act = () => { toggle(r.key); onSelect(last.id); };
          return (
            <Fragment key={r.key}>
              <tr
                className={r.events.some((e) => e.id === selectedId) && !expanded ? tableStyles.selected : undefined}
                tabIndex={0}
                aria-expanded={expanded}
                onClick={act}
                onKeyDown={(k) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); act(); } }}
              >
                <td className="mono muted" title={flapIds(r)}>{last.id}</td>
                <td><span className={styles.sevCell}><StatusIcon status={severityStatus(last.severity)} size={14} />{SEVERITY_TEXT[last.severity]}</span></td>
                <td className="mono">{last.time ? formatDateTime(last.time) : "—"}</td>
                <td>
                  <span className={styles.caret} aria-hidden>{expanded ? "▾" : "▸"}</span>
                  {last.message}
                  <span className={styles.flap}>{flapSummary(r)}{expanded ? "" : ` · ${t("показать записи ({n})", { n: r.events.length })}`}</span>
                </td>
                <td className="muted">{last.sensor}</td>
              </tr>
              {expanded && r.events.map((e) => eventRow(e, true))}
            </Fragment>
          );
        })}
      </tbody>
    </Table>
  );
}
