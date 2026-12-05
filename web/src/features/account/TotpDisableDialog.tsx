import { useState } from "react";
import { Button, Dialog, Field, useToast, PasswordInput } from "@/shared/ui";
import { api } from "@/platform/api/client";
import { t } from "./i18n";
import styles from "./account.module.css";

/** Выключение кодов: нужен пароль и текущий код, чтобы чужой в открытом браузере их не снял. */
export function TotpDisableDialog({ onClose }: { onClose: (changed: boolean) => void }) {
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const clean = code.replace(/\s/g, "");

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/account/totp", { method: "DELETE", body: { password, code: clean } });
      toast.show(t("Одноразовые коды выключены"));
      onClose(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={t("Выключить одноразовые коды?")}
      onClose={() => onClose(false)}
      footer={
        <>
          <Button onClick={() => onClose(false)}>{t("Отмена")}</Button>
          <Button variant="danger" disabled={busy || !password || !/^\d{6}$/.test(clean)} onClick={() => void submit()}>{busy ? t("Выключаем…") : t("Выключить")}</Button>
        </>
      }
    >
      <p className={styles.text}>{t("После этого в панель будет пускать один пароль.")}</p>
      <form className={styles.stack} style={{ gap: 10 }} onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Field label={t("Пароль панели")}>
          <PasswordInput autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        <Field label={t("Код из приложения")}>
          <input className={`${styles.code} mono`} inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={(e) => setCode(e.target.value)} />
        </Field>
      </form>
      {error && <div role="alert" className={styles.error}>{error}</div>}
    </Dialog>
  );
}
