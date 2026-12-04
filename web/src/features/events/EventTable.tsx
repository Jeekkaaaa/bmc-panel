import type { BmcEvent } from "@/shared/api/types";
import { formatDateTime } from "@/shared/format/dates";
import { SEVERITY_TEXT, severityStatus } from "@/shared/format/status";
import { StatusIcon, Table, tableStyles } from "@/shared/ui";
import styles from "./EventTable.module.css";

interface Props { items: BmcEvent[]; selectedId: number | undefined; onSelect: (id: number) => void }

export function EventTable({ items, selectedId, onSelect }: Props) {
  return (
    <Table clickable style={{ alignSelf: "start" }}>
      <thead>
        <tr><th className={styles.id}>№</th><th className={styles.sev}>Серьёзность</th><th className={styles.time}>Дата и время</th><th>Сообщение</th><th>Датчик</th></tr>
      </thead>
      <tbody>
        {items.length === 0 && <tr><td colSpan={5} className="muted">Нет записей по этим условиям</td></tr>}
        {items.map((e) => (
          <tr
            key={e.id}
            className={e.id === selectedId ? tableStyles.selected : undefined}
            tabIndex={0}
            aria-selected={e.id === selectedId}
            onClick={() => onSelect(e.id)}
            onKeyDown={(k) => { if (k.key === "Enter" || k.key === " ") { k.preventDefault(); onSelect(e.id); } }}
          >
            <td className="mono muted">{e.id}</td>
            <td><span className={styles.sevCell}><StatusIcon status={severityStatus(e.severity)} size={14} />{SEVERITY_TEXT[e.severity]}</span></td>
            <td className="mono">{e.time ? formatDateTime(e.time) : "—"}</td>
            <td>{e.message}{e.known && <span className={styles.known}> · известная</span>}</td>
            <td className="muted">{e.sensor}</td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}
