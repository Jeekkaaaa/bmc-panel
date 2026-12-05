import { Link } from "react-router-dom";
import type { Sensor } from "@/shared/api/types";
import { ROUTES } from "@/shared/config/routes";
import { formatWithUnit } from "@/shared/format/numbers";
import { Button, RangeBar, StatusIcon, Table, useToast } from "@/shared/ui";
import { apiPut } from "@/platform/api/client";
import styles from "./SensorTable.module.css";
import { t } from "./i18n";

const COLOR = { ok: "var(--text)", off: "var(--muted)", warn: "var(--warn)", crit: "var(--crit)" } as const;

/** Вентилятор стоит на нуле, а недавно крутился: возможно, его сняли — тогда датчик можно скрыть здесь же. */
const stoppedFan = (s: Sensor) => s.kind === "fan" && s.value === 0 && !s.hidden;

export function SensorTable({ sensors, empty = t("Нет датчиков"), onChanged }: { sensors: Sensor[]; empty?: string; onChanged?: () => void }) {
  const toast = useToast();
  const hide = async (name: string) => {
    try {
      await apiPut("/api/sensors/hidden", { name, hidden: true });
      toast.show(t("«{name}» скрыт. Вернуть можно в «BMC → Датчики и пороги»", { name }));
      onChanged?.();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : String(e), true);
    }
  };
  return (
    <Table>
      <thead>
        <tr><th>{t("Датчик")}</th><th className={styles.value}>{t("Значение")}</th><th>{t("Шкала порогов")}</th><th>{t("Состояние")}</th></tr>
      </thead>
      <tbody>
        {sensors.length === 0 && <tr><td colSpan={4} className="muted">{empty}</td></tr>}
        {sensors.map((s) => (
          <tr key={s.name}>
            <td>
              {s.name}
              {s.note && <span className={styles.note}>{s.note}</span>}
            </td>
            <td className={`${styles.value} mono`} style={{ color: COLOR[s.status], fontWeight: 500 }}>{formatWithUnit(s.value, s.unit)}</td>
            <td className={styles.bar}><RangeBar sensor={s} /></td>
            <td>
              <span className={styles.state}>
                <StatusIcon status={s.status} size={14} />{STATE_TEXT[s.status]}
                {onChanged && stoppedFan(s) && <Button small onClick={() => void hide(s.name)}>{t("Скрыть")}</Button>}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

const STATE_TEXT = { ok: t("Норма"), warn: t("Внимание"), crit: t("Авария"), off: t("Нет данных") } as const;

/** Строка «скрыто N: …» со ссылкой на настройки датчиков. */
export function HiddenNote({ hidden }: { hidden: Sensor[] }) {
  if (hidden.length === 0) return null;
  return (
    <div className={styles.hidden}>
      {t("Скрыто {n}: {names}.", { n: hidden.length, names: hidden.map((s) => s.name).join(", ") })} <Link to={ROUTES.settingsSensors}>{t("Показать в настройках")}</Link>
    </div>
  );
}
