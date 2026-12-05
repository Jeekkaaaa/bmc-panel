import { useState, type FormEvent } from "react";
import { Button, Field } from "@/shared/ui";
import type { SetupAccountResult } from "@/shared/api/types";
import { api } from "@/platform/api/client";
import { useSession } from "@/platform/session/SessionProvider";
import { t } from "./i18n";
import { PASSWORD_MIN, passwordStrength } from "./setup";
import styles from "./Setup.module.css";

const METER = ["var(--border)", "var(--crit)", "var(--warn)", "var(--ok)"];

/** Шаг 1: первая учётка панели и, по желанию, одноразовые коды. */
export function AccountStep({ onDone }: { onDone: () => void }) {
  const { enter } = useSession();
  const [user, setUser] = useState("admin");
  const [pass, setPass] = useState("");
  const [pass2, setPass2] = useState("");
  const [totp, setTotp] = useState(false);
  const [secret, setSecret] = useState<SetupAccountResult | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const strength = passwordStrength(pass);
  const mismatch = pass2 !== "" && pass2 !== pass;
  const ready = user.trim() !== "" && [...pass].length >= PASSWORD_MIN && pass === pass2;

  const create = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await api<SetupAccountResult>("/api/setup/account", { method: "POST", body: { user: user.trim(), password: pass, totp } });
      await enter();
      if (r.totpSecret) setSecret(r);
      else onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/api/setup/totp", { method: "POST", body: { code: code.trim() } });
      onDone();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  };

  if (secret) {
    return (
      <form onSubmit={(e) => void confirm(e)}>
        <div className={styles.body}>
          <h1 id="setup-title" className={styles.title}>{t("Одноразовые коды")}</h1>
          <p className={styles.lead}>
            {t("Добавьте ключ в приложение кодов (Google Authenticator, Aegis, 1Password) вручную или откройте ссылку на телефоне. Потом введите шесть цифр, которые оно покажет.")}
          </p>
          <div className={styles.cols}>
            <div className={styles.form}>
              <div className={styles.secret} aria-label={t("Ключ для приложения")}>{secret.totpSecret}</div>
              <a href={secret.otpauth} style={{ fontSize: 12 }}>{t("Открыть в приложении кодов")}</a>
            </div>
            <div className={styles.form}>
              <Field label={t("Код из приложения")} hint={t("шесть цифр, обновляются каждые 30 секунд")}>
                <input className="mono" inputMode="numeric" autoComplete="one-time-code" maxLength={6} autoFocus value={code} onChange={(e) => setCode(e.target.value)} />
              </Field>
              {error && <div role="alert" className={styles.error}>{error}</div>}
            </div>
          </div>
        </div>
        <div className={styles.foot}>
          <Button onClick={onDone}>{t("Без кодов, только пароль")}</Button>
          <Button type="submit" variant="primary" disabled={busy || !/^\d{6}$/.test(code.trim())}>
            {busy ? t("Проверяем…") : t("Включить коды")}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={(e) => void create(e)}>
      <div className={styles.body}>
        <h1 id="setup-title" className={styles.title}>{t("Учётка панели")}</h1>
        <p className={styles.lead}>
          {t("Ей вы будете входить в панель. Учётка одна; пароль хранится на машине панели только в виде хеша. Пока её нет, эту страницу видит любой, кто откроет адрес панели, поэтому пройдите шаг сразу.")}
        </p>
        <div className={styles.cols}>
          <div className={styles.form}>
            <Field label={t("Имя")}>
              <input autoComplete="username" value={user} onChange={(e) => setUser(e.target.value)} />
            </Field>
            <Field label={t("Пароль")}>
              <input type="password" autoComplete="new-password" autoFocus value={pass} onChange={(e) => setPass(e.target.value)} />
            </Field>
            <div className={styles.meter} aria-live="polite">
              <div className={styles.meterBar}>
                <div className={styles.meterFill} style={{ width: `${(strength.score / 3) * 100}%`, background: METER[strength.score] }} />
              </div>
              <span>{strength.label || t("не короче {n} символов", { n: PASSWORD_MIN })}</span>
            </div>
            <Field label={t("Пароль ещё раз")} hint={mismatch ? <span style={{ color: "var(--crit)" }}>{t("не совпадает")}</span> : undefined}>
              <input type="password" autoComplete="new-password" value={pass2} onChange={(e) => setPass2(e.target.value)} />
            </Field>
          </div>
          <div className={styles.form}>
            <Field inline label={t("Одноразовые коды при входе")}>
              <input type="checkbox" checked={totp} onChange={(e) => setTotp(e.target.checked)} />
            </Field>
            <span className={styles.footNote}>
              {t("Кроме пароля, панель будет спрашивать шесть цифр из приложения на телефоне. Советуем, если панель видна из интернета.")}
            </span>
            {error && <div role="alert" className={styles.error}>{error}</div>}
          </div>
        </div>
      </div>
      <div className={styles.foot}>
        <span className={styles.footNote}>{t("Дальше панель поищет BMC в сети")}</span>
        <Button type="submit" variant="primary" disabled={busy || !ready}>{busy ? t("Создаём…") : t("Создать учётку")}</Button>
      </div>
    </form>
  );
}
