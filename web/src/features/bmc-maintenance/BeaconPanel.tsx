import { useState } from "react";
import { Button, Field, Panel, useToast } from "@/shared/ui";
import { apiPost } from "@/platform/api/client";
import { t } from "./i18n";

export function BeaconPanel() {
  const toast = useToast();
  const [seconds, setSeconds] = useState(60);
  const [busy, setBusy] = useState(false);

  const send = async (s: number) => {
    setBusy(true);
    try {
      await apiPost("/api/identify", { seconds: s });
      toast.show(s > 0 ? t("Маяк горит {s} с", { s }) : t("Маяк погашен"));
    } catch (e) {
      toast.show(e instanceof Error ? e.message : String(e), true);
    } finally {
      setBusy(false);
    }
  };

  const valid = Number.isInteger(seconds) && seconds >= 1 && seconds <= 255;
  return (
    <Panel
      title={t("Маяк")}
      padded
      footer={
        <>
          <Button variant="primary" disabled={busy || !valid} onClick={() => void send(seconds)}>{t("Включить")}</Button>
          <Button disabled={busy} onClick={() => void send(0)}>{t("Погасить")}</Button>
        </>
      }
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 320 }}>
        <span className="muted" style={{ lineHeight: 1.5 }}>{t("Мигает индикатор на корпусе, чтобы найти сервер в стойке.")}</span>
        <Field label={t("Сколько секунд")} hint={t("от 1 до 255 (предел IPMI)")}>
          <input type="number" min={1} max={255} className="mono" value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} />
        </Field>
      </div>
    </Panel>
  );
}
