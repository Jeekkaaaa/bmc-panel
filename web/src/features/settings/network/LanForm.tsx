import { useState } from "react";
import type { LanConfig } from "@/shared/api/types";
import { ConfirmDialog, Field, Panel } from "@/shared/ui";
import { FormFooter } from "@/shared/forms/FormFooter";
import { useAction } from "@/shared/forms/useAction";
import { useDraft } from "@/shared/forms/useDraft";
import { apiPut } from "@/platform/api/client";
import { isIPv4, isNetmask } from "./ipv4";
import styles from "./Network.module.css";

function validate(l: LanConfig): string | null {
  if (l.source !== "static") return null;
  if (!isIPv4(l.ip)) return "Адрес IP: нужен вид 192.168.1.20";
  if (!isNetmask(l.mask)) return "Маска подсети указана неверно";
  if (l.gateway && !isIPv4(l.gateway)) return "Шлюз: нужен вид 192.168.1.1";
  if (!Number.isInteger(l.vlan) || l.vlan < 0 || l.vlan > 4094) return "VLAN: число от 0 до 4094, 0 — выключен";
  return null;
}

export function LanForm({ lan, onApplied }: { lan: LanConfig; onApplied: () => void }) {
  const { draft, patch, reset, dirty } = useDraft(lan);
  const action = useAction();
  const [confirming, setConfirming] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  if (!draft) return null;
  const isStatic = draft.source === "static";

  const askApply = () => {
    const err = validate(draft);
    setFormError(err);
    if (!err) setConfirming(true);
  };

  const apply = async () => {
    const { source, ip, mask, gateway, vlan } = draft;
    const ok = await action.run(() => apiPut("/api/network/lan", { source, ip, mask, gateway, vlan, confirm: "yes" }), "Применено. Подтвердите новые настройки в плашке выше в течение 2 минут");
    setConfirming(false);
    if (ok) onApplied();
  };

  return (
    <Panel
      title="Сетевой порт BMC"
      footer={<FormFooter dirty={dirty} pending={action.pending} result={formError ? { ok: false, text: formError } : action.result} onApply={askApply} onCancel={() => { reset(); setFormError(null); }} />}
    >
      <div className={styles.form}>
        <fieldset className={styles.radios}>
          <legend className={styles.legend}>Получение адреса</legend>
          <label><input type="radio" name="lan-source" checked={draft.source === "dhcp"} onChange={() => patch({ source: "dhcp" })} /> DHCP</label>
          <label><input type="radio" name="lan-source" checked={isStatic} onChange={() => patch({ source: "static" })} /> Статический адрес</label>
        </fieldset>
        <Field label="Адрес IP"><input className="mono" value={draft.ip} disabled={!isStatic} onChange={(e) => patch({ ip: e.target.value })} /></Field>
        <Field label="Маска подсети"><input className="mono" value={draft.mask} disabled={!isStatic} onChange={(e) => patch({ mask: e.target.value })} /></Field>
        <Field label="Шлюз"><input className="mono" value={draft.gateway} disabled={!isStatic} onChange={(e) => patch({ gateway: e.target.value })} /></Field>
        <Field label="VLAN" hint="0 — выключен">
          <input className="mono" type="number" min={0} max={4094} value={draft.vlan} onChange={(e) => patch({ vlan: Number(e.target.value) })} />
        </Field>
        <Field label="MAC-адрес"><input className="mono" value={draft.mac} readOnly /></Field>
        <span className={styles.hint}>Канал {draft.channel}. Если адрес сменится, панель найдёт BMC заново по MAC и серийному номеру.</span>
      </div>
      {confirming && (
        <ConfirmDialog
          title="Изменить сетевые настройки BMC?"
          text="После применения BMC может поменять адрес. Панель найдёт его заново и попросит подтвердить новые настройки в течение 2 минут, иначе вернёт старые."
          consequences="Сервер работает дальше. Вернуть старые панель сможет, только если найдёт BMC по новым настройкам: при неверной маске, шлюзе или VLAN до BMC придётся добираться через BIOS сервера или по месту."
          okLabel="Применить"
          busy={action.pending}
          error={action.result && !action.result.ok ? action.result.text : null}
          onConfirm={() => void apply()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </Panel>
  );
}
