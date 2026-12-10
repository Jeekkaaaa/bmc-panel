import { Link } from "react-router-dom";
import type { HistorySeries, Sensor } from "@/shared/api/types";
import { Sparkline } from "@/shared/chart/Sparkline";
import { ROUTES } from "@/shared/config/routes";
import { formatNumber } from "@/shared/format/numbers";
import { Button, RangeBar, StatusIcon } from "@/shared/ui";
import { margin } from "@/shared/ui/scale";
import { STATE_TEXT, thresholdsText } from "./sensorView";
import { stoppedFan, useHideSensor } from "./useHideSensor";
import styles from "./SensorTable.module.css";
import { t } from "./i18n";

interface Group { title: string; sensors: Sensor[] }

interface Props {
  sensors?: Sensor[];
  /** строки по группам с подписью слева; без групп — одним списком */
  groups?: Group[];
  empty?: string;
  onChanged?: () => void;
  /** история для мини-графиков по имени датчика; нет — колонки нет */
  history?: Record<string, HistorySeries>;
  historyLabel?: string;
}

/** Таблица датчиков: значение, шкала порогов BMC, пороги, запас до предупреждения, ход за период, состояние. */
export function SensorTable({ sensors, groups, empty = t("Нет датчиков"), onChanged, history, historyLabel }: Props) {
  const hide = useHideSensor(onChanged);
  const list: Group[] = groups ?? [{ title: "", sensors: sensors ?? [] }];
  const grouped = !!groups;
  const all = list.flatMap((g) => g.sensors);
  // Строка с наименьшим запасом выделена весом, не цветом: цвет — только у отклонений.
  let nearest: string | null = null;
  let best = Infinity;
  for (const s of all) { const m = margin(s.thresholds, s.value); if (m !== null && m < best) { best = m; nearest = s.name; } }
  const cols = 6 + (grouped ? 1 : 0) + (history ? 1 : 0);

  return (
    <div className={styles.scroll}>
      <table className={styles.table}>
        <thead>
          <tr>
            {grouped && <th className={styles.group}><span className="visually-hidden">{t("Группа")}</span></th>}
            <th>{t("Датчик")}</th>
            <th className={styles.num}>{t("Сейчас")}</th>
            <th className={styles.scale}>{t("Шкала порогов")}</th>
            <th className={styles.num} title={t("предупреждение / авария")}>{t("Пороги")}</th>
            <th className={styles.num}>{t("Запас")}</th>
            {history && <th>{historyLabel}</th>}
            <th>{t("Состояние")}</th>
          </tr>
        </thead>
        {all.length === 0 && <tbody><tr><td colSpan={cols} className="muted">{empty}</td></tr></tbody>}
        {list.map((g) => g.sensors.length > 0 && (
          <tbody key={g.title} className={styles.body}>
            {g.sensors.map((s, i) => {
              const m = margin(s.thresholds, s.value);
              const th = thresholdsText(s.thresholds);
              const cls = [styles[s.status] ?? "", s.name === nearest ? styles.near : ""].join(" ");
              return (
                  <tr key={s.name} className={cls}>
                    {grouped && i === 0 && <th scope="rowgroup" rowSpan={g.sensors.length} className={styles.group}>{g.title}</th>}
                    <td className={styles.name}>
                      {s.name}
                      {s.note && <span className={styles.note}>{s.note}</span>}
                    </td>
                    <td className={`${styles.num} ${styles.value}`}><span className="num-tight">{formatNumber(s.value)}</span>{s.value !== null && s.unit && <span className="unit">{s.unit}</span>}</td>
                    <td className={styles.scale}><RangeBar sensor={s} /></td>
                    <td className={`${styles.num} ${styles.th}`}>{th ? <span className="num-tight">{th}</span> : <span className={styles.none}>{t("не заданы")}</span>}</td>
                    <td className={`${styles.num} ${styles.margin}`}>{m === null ? <span className={styles.none}>—</span> : <><span className="num-tight">{formatNumber(m)}</span>{s.unit && <span className="unit">{s.unit}</span>}</>}</td>
                    {history && <td className={styles.spark}><Sparkline series={history[s.name]} /></td>}
                    <td>
                      <span className={styles.state}>
                        <StatusIcon status={s.status} size={14} />{STATE_TEXT[s.status]}
                        {onChanged && stoppedFan(s) && <Button small onClick={() => void hide(s.name)}>{t("Скрыть")}</Button>}
                      </span>
                    </td>
                  </tr>
              );
            })}
          </tbody>
        ))}
      </table>
    </div>
  );
}

/** Строка «скрыто N: …» со ссылкой на настройки датчиков. */
export function HiddenNote({ hidden }: { hidden: Sensor[] }) {
  if (hidden.length === 0) return null;
  return (
    <p className={styles.hidden}>
      {t("Скрыто {n}: {names}.", { n: hidden.length, names: hidden.map((s) => s.name).join(", ") })} <Link to={ROUTES.settingsSensors}>{t("Показать в настройках")}</Link>
    </p>
  );
}
