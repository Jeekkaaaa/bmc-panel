import { useState, type FormEvent } from "react";
import { Button, Field, PasswordInput } from "@/shared/ui";
import { useSession } from "@/platform/session/SessionProvider";
import styles from "./LoginPage.module.css";
import { t } from "./i18n";

export function LoginPage() {
  const { login, totp, serverName } = useSession();
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    // Кнопка не выключается заранее: по нажатию говорим, чего не хватает, у самого поля.
    const noPw = !password ? t("Введите пароль") : null;
    const badCode = totp && !/^\d{6}$/.test(code.trim()) ? t("Нужен код из шести цифр") : null;
    setPwError(noPw);
    setCodeError(badCode);
    if (noPw || badCode) return;
    setBusy(true);
    setError(null);
    try {
      await login(password, code.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
      setBusy(false);
    }
  };

  return (
    <div className={styles.wrap}>
      <form className={styles.card} onSubmit={(e) => void submit(e)}>
        <h1 className={styles.title}>{t("{name}: вход в панель", { name: serverName })}</h1>
        <Field label={t("Пароль")} error={pwError}>
          <PasswordInput autoComplete="current-password" autoFocus value={password} onChange={(e) => { setPassword(e.target.value); setPwError(null); setError(null); }} />
        </Field>
        {totp && (
          <Field label={t("Код из приложения")} hint={t("шесть цифр")} error={codeError}>
            <input className="mono" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="\d{6}" value={code} onChange={(e) => { setCode(e.target.value); setCodeError(null); setError(null); }} />
          </Field>
        )}
        {error && <div role="alert" className={styles.error}>{error}</div>}
        <Button type="submit" variant="primary" disabled={busy}>{busy ? t("Проверяем…") : t("Войти")}</Button>
      </form>
    </div>
  );
}
