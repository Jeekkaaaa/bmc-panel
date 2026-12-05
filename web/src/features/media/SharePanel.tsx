import { useState } from "react";
import type { MediaShare, RemoteMediaView } from "@/shared/api/types";
import { Banner, Button, ConfirmDialog, Field, Panel, useToast } from "@/shared/ui";
import { apiPost, apiPut } from "@/platform/api/client";
import { shareAddress } from "./media";
import styles from "./Media.module.css";
import { t } from "./i18n";

/** Откуда BMC берёт образы: папка самой панели одной кнопкой или своя папка NFS/Samba. */
export function SharePanel({ data, reload }: { data: RemoteMediaView; reload: () => void }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<MediaShare>({ ...data.share, enabled: true, password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [askOff, setAskOff] = useState(false);

  const run = async (fn: () => Promise<unknown>, ok: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      toast.show(ok);
      setEditing(false);
      setAskOff(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      reload();
    }
  };
  const set = (patch: Partial<MediaShare>) => setDraft({ ...draft, ...patch });
  const s = data.share;
  const active = data.slots.some((x) => x.state === "active" || x.state === "starting");

  return (
    <Panel
      title={t("Общая папка с образами")}
      actions={
        !editing && (
          <>
            {s.enabled && <Button small disabled={busy} onClick={() => setAskOff(true)}>{t("Выключить")}</Button>}
            <Button small onClick={() => { setDraft({ ...s, enabled: true, password: "", type: s.type || "cifs" }); setEditing(true); }}>
              {t("Своя папка…")}
            </Button>
            {data.panelShare && !data.usingPanel && (
              <Button small variant="primary" disabled={busy} onClick={() => void run(() => apiPost("/api/media/share/panel"), t("BMC берёт образы из папки панели"))}>
                {t("Папка панели")}
              </Button>
            )}
          </>
        )
      }
    >
      {error && <div className={styles.banner}><Banner tone="warn">{error}</Banner></div>}
      {!editing && (
        <div className={styles.share}>
          {s.enabled ? (
            <span>
              {t("BMC берёт образы из")} <span className="mono">{shareAddress(s.type, s.server, s.path)}</span>
              {s.type === "cifs" ? t(" (Samba, учётка {user})", { user: s.user }) : " (NFS)"}
              {data.usingPanel && t(" — это папка панели: загруженные ниже образы видны BMC сразу.")}
            </span>
          ) : (
            <span className="muted">
              {t("Удалённые носители в BMC выключены.")} {data.panelShare
                ? t("Нажмите «Папка панели» — и BMC будет подключать образы, загруженные ниже, без экрана KVM.")
                : t("Укажите папку NFS или Samba, где лежат образы.")}
            </span>
          )}
        </div>
      )}
      {editing && (
        <>
          <div className={styles.form}>
            <Field label={t("Тип")}>
              <select value={draft.type} onChange={(e) => set({ type: e.target.value as MediaShare["type"] })}>
                <option value="cifs">Samba (CIFS)</option>
                <option value="nfs">NFS</option>
              </select>
            </Field>
            <Field label={t("IP-адрес сервера")}><input className="mono" value={draft.server} onChange={(e) => set({ server: e.target.value })} /></Field>
            <Field label={t("Путь")} hint={draft.type === "cifs" ? t("имя общей папки, например /iso") : t("экспорт NFS, например /srv/iso")}>
              <input className="mono" value={draft.path} onChange={(e) => set({ path: e.target.value })} />
            </Field>
            {draft.type === "cifs" && (
              <>
                <Field label={t("Учётка")}><input value={draft.user} onChange={(e) => set({ user: e.target.value })} autoComplete="off" /></Field>
                <Field label={t("Пароль")} hint={t("BMC сохранённый пароль не показывает: вводите при каждом сохранении, до 32 символов")}>
                  <input type="password" value={draft.password ?? ""} onChange={(e) => set({ password: e.target.value })} autoComplete="new-password" />
                </Field>
                <Field label={t("Домен")} hint={t("обычно пусто")}><input value={draft.domain} onChange={(e) => set({ domain: e.target.value })} /></Field>
              </>
            )}
          </div>
          <div className={styles.row} style={{ padding: "0 14px 14px" }}>
            <Button variant="primary" disabled={busy} onClick={() => void run(() => apiPut("/api/media/share", draft), t("Папка сохранена в BMC"))}>
              {busy ? t("Сохраняю…") : t("Сохранить в BMC")}
            </Button>
            <Button onClick={() => setEditing(false)}>{t("Отмена")}</Button>
          </div>
        </>
      )}
      {askOff && (
        <ConfirmDialog
          title={t("Выключить удалённые носители?")}
          text={t("BMC перестанет брать образы из общей папки.")}
          consequences={active ? t("Подключённые сейчас образы пропадут у сервера.") : undefined}
          okLabel={t("Выключить")}
          busy={busy}
          error={error}
          onConfirm={() => void run(() => apiPut("/api/media/share", { ...s, enabled: false }), t("Удалённые носители выключены"))}
          onCancel={() => setAskOff(false)}
        />
      )}
    </Panel>
  );
}
