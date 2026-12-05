import { useState, type FormEvent } from "react";
import { Button, Field } from "@/shared/ui";
import { useSession } from "@/platform/session/SessionProvider";
import styles from "./LoginPage.module.css";
import { t } from "./i18n";

export function LoginPage() {
  const { login, totp, serverName } = useSession();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(password, code.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  const codeOk = !totp || /^\d{6}$/.test(code.trim());

  return (
    <div className={styles.wrap}>
      <form className={styles.card} onSubmit={(e) => void submit(e)}>
        <h1 className={styles.title}>{t("{name}: вход в панель", { name: serverName })}</h1>
        <Field label={t("Пароль")}>
          <input type="password" autoComplete="current-password" autoFocus value={password} onChange={(e) => setPassword(e.target.value)} />
        </Field>
        {totp && (
          <Field label={t("Код из приложения")} hint={t("шесть цифр")}>
            <input className="mono" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" value={code} onChange={(e) => setCode(e.target.value)} />
          </Field>
        )}
        {error && <div role="alert" className={styles.error}>{error}</div>}
        <Button type="submit" variant="primary" disabled={busy || !password || !codeOk}>{busy ? t("Проверяем…") : t("Войти")}</Button>
      </form>
    </div>
  );
}
