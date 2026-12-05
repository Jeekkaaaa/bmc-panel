import type { ClockInfo, NtpConfig } from "@/shared/api/types";
import { Field, Panel } from "@/shared/ui";
import { FormFooter } from "@/shared/forms/FormFooter";
import { useAction } from "@/shared/forms/useAction";
import { useDraft } from "@/shared/forms/useDraft";
import { apiPut } from "@/platform/api/client";
import { formatClock } from "@/shared/format/dates";
import styles from "./Network.module.css";
import { t } from "../i18n";

export function NtpForm({ ntp, clock, onApplied }: { ntp: NtpConfig; clock: ClockInfo; onApplied: () => void }) {
  const { draft, patch, reset, dirty } = useDraft(ntp);
  const action = useAction();
  if (!draft) return null;

  const apply = async () => {
    const ok = await action.run(() => apiPut("/api/network/ntp", draft));
    if (ok) onApplied();
  };

  return (
    <Panel
      title={t("Время")}
      footer={<FormFooter dirty={dirty} pending={action.pending} result={action.result} onApply={() => void apply()} onCancel={reset} />}
    >
      <div className={styles.form}>
        <Field inline label={t("Синхронизировать по NTP")}>
          <input type="checkbox" checked={draft.enabled} onChange={(e) => patch({ enabled: e.target.checked })} />
        </Field>
        <Field label={t("Сервер NTP 1")}><input className="mono" value={draft.server1} disabled={!draft.enabled} onChange={(e) => patch({ server1: e.target.value })} /></Field>
        <Field label={t("Сервер NTP 2")}><input className="mono" value={draft.server2} disabled={!draft.enabled} onChange={(e) => patch({ server2: e.target.value })} /></Field>
        <Field label={t("Часы BMC")} hint={driftText(clock.driftSec)}><input className="mono" value={formatClock(clock.time)} readOnly /></Field>
        <Field label={t("Пояс часов BMC")} hint={t("BMC держит местное время, панель переводит время журнала в ваше")}><input className="mono" value={clock.timezone} readOnly /></Field>
      </div>
    </Panel>
  );
}

function driftText(sec: number): string {
  if (Math.abs(sec) < 5) return t("идут точно");
  return sec > 0 ? t("спешат на {n} с", { n: sec }) : t("отстают на {n} с", { n: -sec });
}
