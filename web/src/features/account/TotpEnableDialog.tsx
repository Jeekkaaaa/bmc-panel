import { useState } from "react";
import type { TotpStart } from "@/shared/api/types";
import { Banner, Button, Dialog, Field, useToast, PasswordInput } from "@/shared/ui";
import { apiPost } from "@/platform/api/client";
import { t } from "./i18n";
import styles from "./account.module.css";

const group4 = (s: string) => s.replace(/(.{4})/g, "$1 ").trim();

/** Включение кодов: пароль → QR и ключ → код из приложения. Коды включаются, только если код верный. */
export function TotpEnableDialog({ onClose }: { onClose: (changed: boolean) => void }) {
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [start, setStart] = useState<TotpStart | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clean = code.replace(/\s/g, "");

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setBusy(false); }
  };
  const begin = () => run(async () => setStart(await apiPost<TotpStart>("/api/account/totp", { password })));
  const confirm = () => run(async () => {
    await apiPost("/api/account/totp/confirm", { code: clean });
    toast.show(t("Одноразовые коды включены"));
    onClose(true);
  });
  const copy = () => { if (start) void navigator.clipboard?.writeText(start.secret).then(() => toast.show(t("Ключ скопирован"))); };

  return (
    <Dialog
      title={t("Включить одноразовые коды")}
      width={640}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("Отмена")}</Button>
          {start
            ? <Button variant="primary" disabled={busy || !/^\d{6}$/.test(clean)} onClick={() => void confirm()}>{busy ? t("Проверяем…") : t("Проверить и включить")}</Button>
            : <Button variant="primary" disabled={busy || !password} onClick={() => void begin()}>{busy ? t("Проверяем…") : t("Дальше")}</Button>}
        </>
      }
    >
      {!start && (
        <form onSubmit={(e) => { e.preventDefault(); void begin(); }}>
          <Field label={t("Пароль панели")} hint={t("чтобы включить коды, подтвердите, что это вы")}>
            <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        </form>
      )}
      {start && (
        <form className={styles.enable} onSubmit={(e) => { e.preventDefault(); void confirm(); }}>
          {start.qr ? <img className={styles.qr} src={start.qr} alt={t("QR-код для приложения кодов")} /> : null}
          <div className={styles.stack} style={{ gap: 12, minWidth: 0, flex: 1 }}>
            <ol className={styles.steps}>
              <li>{t("Отсканируйте код приложением на телефоне.")}</li>
              <li>{t("Не сканируется — введите ключ вручную:")}</li>
            </ol>
            <div className={styles.secret}>
              <span className={`${styles.key} mono`}>{group4(start.secret)}</span>
              <Button small onClick={copy}>{t("Копировать")}</Button>
            </div>
            <Field label={t("3. Код из приложения")} hint={t("шесть цифр, меняются каждые 30 секунд")}>
              <input className={`${styles.code} mono`} inputMode="numeric" autoComplete="one-time-code" maxLength={7} autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
            </Field>
          </div>
        </form>
      )}
      {start && (
        <Banner tone="warn">
          {t("Телефон потерян — коды выключаются командой на машине панели:")} <span className="mono" style={{ whiteSpace: "nowrap" }}>bmc-panel totp-off</span>. {t("Ключ лучше сохранить в надёжном месте.")}
        </Banner>
      )}
      {error && <div role="alert" className={styles.error}>{error}</div>}
    </Dialog>
  );
}
