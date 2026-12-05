import { useState } from "react";
import type { Sensor } from "@/shared/api/types";
import { formatNumber, formatWithUnit } from "@/shared/format/numbers";
import { Button, useToast } from "@/shared/ui";
import { useDraft } from "@/shared/forms/useDraft";
import { apiPut } from "@/platform/api/client";
import { changedKeys, fromText, THRESHOLD_KEYS, toText, type ThresholdText } from "./thresholdsForm";
import styles from "./SensorRow.module.css";
import { t } from "../i18n";

const COLOR = { ok: undefined, off: "var(--muted)", warn: "var(--warn)", crit: "var(--crit)" } as const;

export function SensorRow({ sensor, onChanged }: { sensor: Sensor; onChanged: () => void }) {
  const toast = useToast();
  const { draft, setDraft, reset, dirty } = useDraft<ThresholdText>(toText(sensor.thresholds));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const original = sensor.original?.thresholds;
  const changed = original ? changedKeys(sensor.thresholds, original) : [];

  const restore = async () => {
    if (!original) return;
    setBusy(true);
    setError(null);
    try {
      await apiPut("/api/sensors/thresholds", { name: sensor.name, thresholds: original });
      toast.show(t("Пороги «{name}» возвращены к исходным", { name: sensor.name }));
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const save = async () => {
    if (!draft) return;
    const parsed = fromText(draft);
    if (!parsed.ok) { setError(parsed.error); return; }
    setBusy(true);
    setError(null);
    try {
      await apiPut("/api/sensors/thresholds", { name: sensor.name, thresholds: parsed.value });
      toast.show(t("Пороги «{name}» сохранены", { name: sensor.name }));
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const toggleHidden = async (hidden: boolean) => {
    try {
      await apiPut("/api/sensors/hidden", { name: sensor.name, hidden });
      onChanged();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : String(e), true);
    }
  };

  return (
    <tr className={sensor.hidden ? styles.hidden : undefined}>
      <td>
        {sensor.name}
        {sensor.note && <span className={styles.note}>{sensor.note}</span>}
      </td>
      <td className="mono" style={{ color: COLOR[sensor.status], fontWeight: 500 }}>{formatWithUnit(sensor.value, sensor.unit)}</td>
      {THRESHOLD_KEYS.map(({ key, label }) => (
        <td key={key} className={styles.cell}>
          <input
            className={`${styles.input} mono`}
            inputMode="decimal"
            aria-label={t("{name}: {label} порог", { name: sensor.name, label: label.toLowerCase() })}
            value={draft?.[key] ?? ""}
            onChange={(e) => draft && setDraft({ ...draft, [key]: e.target.value })}
          />
          {original && changed.includes(key) && (
            <span className={styles.was}>
              {original[key] === null ? t("было: не задан") : t("было {value}", { value: formatNumber(original[key]) })}
            </span>
          )}
        </td>
      ))}
      <td>
        <label className={styles.hide}>
          <input type="checkbox" checked={sensor.hidden} onChange={(e) => void toggleHidden(e.target.checked)} />
          {t("скрыть")}
        </label>
      </td>
      <td className={styles.actions}>
        {dirty && <Button small variant="primary" disabled={busy} onClick={() => void save()}>{t("Сохранить")}</Button>}
        {dirty && <Button small disabled={busy} onClick={() => { reset(); setError(null); }}>{t("Отменить")}</Button>}
        {dirty && <span className={styles.dirty}>{t("не сохранено")}</span>}
        {!dirty && changed.length > 0 && (
          <Button small disabled={busy} onClick={() => void restore()} title={t("Поставить пороги, какими панель увидела их в первый раз")}>
            {t("Вернуть исходные")}
          </Button>
        )}
        {error && <span role="alert" className={styles.error}>{error}</span>}
      </td>
    </tr>
  );
}
