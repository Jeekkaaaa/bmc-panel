import { Link } from "react-router-dom";
import type { Sensor } from "@/shared/api/types";
import { ROUTES } from "@/shared/config/routes";
import { formatWithUnit } from "@/shared/format/numbers";
import { RangeBar, StatusIcon, Table } from "@/shared/ui";
import styles from "./SensorTable.module.css";

const COLOR = { ok: "var(--text)", off: "var(--muted)", warn: "var(--warn)", crit: "var(--crit)" } as const;

export function SensorTable({ sensors, empty = "Нет датчиков" }: { sensors: Sensor[]; empty?: string }) {
  return (
    <Table>
      <thead>
        <tr><th>Датчик</th><th className={styles.value}>Значение</th><th>Шкала порогов</th><th>Состояние</th></tr>
      </thead>
      <tbody>
        {sensors.length === 0 && <tr><td colSpan={4} className="muted">{empty}</td></tr>}
        {sensors.map((s) => (
          <tr key={s.name}>
            <td>{s.name}</td>
            <td className={`${styles.value} mono`} style={{ color: COLOR[s.status], fontWeight: 500 }}>{formatWithUnit(s.value, s.unit)}</td>
            <td className={styles.bar}><RangeBar sensor={s} /></td>
            <td><span className={styles.state}><StatusIcon status={s.status} size={14} />{STATE_TEXT[s.status]}</span></td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

const STATE_TEXT = { ok: "Норма", warn: "Внимание", crit: "Авария", off: "Нет данных" } as const;

/** Строка «скрыто N: …» со ссылкой на настройки датчиков. */
export function HiddenNote({ hidden }: { hidden: Sensor[] }) {
  if (hidden.length === 0) return null;
  return (
    <div className={styles.hidden}>
      Скрыто {hidden.length}: {hidden.map((s) => s.name).join(", ")}. <Link to={ROUTES.settingsSensors}>Показать в настройках</Link>
    </div>
  );
}
