import { useState } from "react";
import { Banner, Button, Field, Panel } from "@/shared/ui";
import { useAction } from "@/shared/forms/useAction";
import { apiPut } from "@/platform/api/client";
import { t } from "./i18n";
import styles from "./account.module.css";

/** Смена пароля панели. Учётку из файла настроек здесь не сменить — показываем, где она задана. */
export function PasswordPanel({ env, minLen, onChanged }: { env: boolean; minLen: number; onChanged: () => void }) {
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const action = useAction();
  const dirty = cur !== "" || next !== "" || again !== "";
  const mismatch = again !== "" && next !== again;
  const short = next !== "" && [...next].length < minLen;

  if (env) {
    return (
      <Panel title={t("Пароль")}>
        <div className={styles.body}>
          <Banner tone="info">
            {t("Пароль задан в файле настроек службы (")}<span className="mono">PANEL_PASSWORD_HASH</span> {t("или")} <span className="mono">PANEL_PASSWORD</span> {t("в")}{" "}
            <span className="mono">/etc/bmc-panel.env</span>{t("), поэтому здесь его не сменить. Уберите эти строки и перезапустите службу: панель откроет мастер, и в нём можно будет создать учётку, которую меняют здесь.")}
          </Banner>
        </div>
      </Panel>
    );
  }

  const reset = () => { setCur(""); setNext(""); setAgain(""); action.clear(); };
  const submit = async () => {
    const ok = await action.run(() => apiPut("/api/account/password", { current: cur, password: next }), t("Пароль сменён, другие браузеры вышли"));
    if (ok) { setCur(""); setNext(""); setAgain(""); onChanged(); }
  };

  return (
    <Panel
      title={t("Пароль")}
      footer={
        <>
          <span className={styles.hintLeft}>{t("Другие браузеры выйдут из панели")}</span>
          {action.result && <span role={action.result.ok ? "status" : "alert"} className={action.result.ok ? undefined : styles.error}>{action.result.text}</span>}
          <Button disabled={!dirty || action.pending} onClick={reset}>{t("Отменить")}</Button>
          <Button variant="primary" disabled={!cur || !next || mismatch || short || next !== again || action.pending} onClick={() => void submit()}>
            {action.pending ? t("Меняется…") : t("Сменить пароль")}
          </Button>
        </>
      }
    >
      <form className={styles.body} onSubmit={(e) => { e.preventDefault(); void submit(); }}>
        <Field label={t("Текущий пароль")}>
          <input type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} />
        </Field>
        <div className={styles.pair}>
          <Field label={t("Новый пароль")} hint={t("не короче {n} символов", { n: minLen })}>
            <input type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} />
          </Field>
          <Field label={t("Ещё раз")} hint={mismatch ? t("пароли не совпадают") : undefined}>
            <input type="password" autoComplete="new-password" value={again} onChange={(e) => setAgain(e.target.value)} />
          </Field>
        </div>
      </form>
    </Panel>
  );
}
