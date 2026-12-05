import { useState } from "react";
import type { LanConfig } from "@/shared/api/types";
import { ConfirmDialog, Field, Panel } from "@/shared/ui";
import { FormFooter } from "@/shared/forms/FormFooter";
import { useAction } from "@/shared/forms/useAction";
import { useDraft } from "@/shared/forms/useDraft";
import { apiPut } from "@/platform/api/client";
import { isIPv4, isNetmask } from "./ipv4";
import styles from "./Network.module.css";
import { t } from "../i18n";

type LanErrors = Partial<Record<"ip" | "mask" | "gateway" | "vlan", string>>;

/** Ошибки по полям: показываются у самих полей. */
function validate(l: LanConfig): LanErrors {
  const e: LanErrors = {};
  if (l.source === "static") {
    if (!isIPv4(l.ip)) e.ip = t("Нужен вид 192.168.1.20");
    if (!isNetmask(l.mask)) e.mask = t("Маска указана неверно, например 255.255.255.0");
    if (l.gateway && !isIPv4(l.gateway)) e.gateway = t("Нужен вид 192.168.1.1");
  }
  if (!Number.isInteger(l.vlan) || l.vlan < 0 || l.vlan > 4094) e.vlan = t("Число от 0 до 4094, 0 — выключен");
  return e;
}

export function LanForm({ lan, onApplied }: { lan: LanConfig; onApplied: () => void }) {
  const { draft, patch, reset, dirty } = useDraft(lan);
  const action = useAction();
  const [confirming, setConfirming] = useState(false);
  const [errs, setErrs] = useState<LanErrors>({});
  const edit = (p: Partial<LanConfig>) => {
    patch(p);
    // Поправили поле — его ошибка уходит.
    setErrs((e) => { const n = { ...e }; for (const k of Object.keys(p)) delete n[k as keyof LanErrors]; return n; });
  };

  if (!draft) return null;
  const isStatic = draft.source === "static";

  const askApply = () => {
    const e = validate(draft);
    setErrs(e);
    if (Object.keys(e).length === 0) setConfirming(true);
  };

  const apply = async () => {
    const { source, ip, mask, gateway, vlan } = draft;
    const ok = await action.run(() => apiPut("/api/network/lan", { source, ip, mask, gateway, vlan, confirm: "yes" }), t("Применено. Подтвердите новые настройки в плашке выше в течение 2 минут"));
    setConfirming(false);
    if (ok) onApplied();
  };

  return (
    <Panel
      title={t("Сетевой порт BMC")}
      footer={<FormFooter dirty={dirty} pending={action.pending} result={Object.keys(errs).length ? { ok: false, text: t("Поправьте выделенные поля") } : action.result} onApply={askApply} onCancel={() => { reset(); setErrs({}); }} />}
    >
      <div className={styles.form}>
        <fieldset className={styles.radios}>
          <legend className={styles.legend}>{t("Получение адреса")}</legend>
          <label><input type="radio" name="lan-source" checked={draft.source === "dhcp"} onChange={() => edit({ source: "dhcp" })} /> DHCP</label>
          <label><input type="radio" name="lan-source" checked={isStatic} onChange={() => edit({ source: "static" })} /> {t("Статический адрес")}</label>
        </fieldset>
        <Field label={t("Адрес IP")} error={errs.ip}><input className="mono" value={draft.ip} disabled={!isStatic} onChange={(e) => edit({ ip: e.target.value })} /></Field>
        <Field label={t("Маска подсети")} error={errs.mask}><input className="mono" value={draft.mask} disabled={!isStatic} onChange={(e) => edit({ mask: e.target.value })} /></Field>
        <Field label={t("Шлюз")} error={errs.gateway}><input className="mono" value={draft.gateway} disabled={!isStatic} onChange={(e) => edit({ gateway: e.target.value })} /></Field>
        <Field label="VLAN" hint={t("0 — выключен")} error={errs.vlan}>
          <input className="mono" type="number" min={0} max={4094} value={draft.vlan} onChange={(e) => edit({ vlan: Number(e.target.value) })} />
        </Field>
        <Field label={t("MAC-адрес")}><input className="mono" value={draft.mac} readOnly /></Field>
        <span className={styles.hint}>{t("Канал {channel}. Если адрес сменится, панель найдёт BMC заново по MAC и серийному номеру.", { channel: draft.channel })}</span>
      </div>
      {confirming && (
        <ConfirmDialog
          title={t("Изменить сетевые настройки BMC?")}
          text={t("После применения BMC может поменять адрес. Панель найдёт его заново и попросит подтвердить новые настройки в течение 2 минут, иначе вернёт старые.")}
          consequences={t("Сервер работает дальше. Вернуть старые панель сможет, только если найдёт BMC по новым настройкам: при неверной маске, шлюзе или VLAN до BMC придётся добираться через BIOS сервера или по месту.")}
          okLabel={t("Применить")}
          busy={action.pending}
          error={action.result && !action.result.ok ? action.result.text : null}
          onConfirm={() => void apply()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </Panel>
  );
}
