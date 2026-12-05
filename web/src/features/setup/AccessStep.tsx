import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Field, PasswordInput } from "@/shared/ui";
import type { CheckStep, SetupCheck } from "@/shared/api/types";
import { api } from "@/platform/api/client";
import { CheckList } from "./CheckList";
import type { Target } from "./SearchStep";
import { t } from "./i18n";
import styles from "./Setup.module.css";

const BLANK: CheckStep[] = [
  { key: "net", title: t("Сеть"), detail: t("BMC отвечает на IPMI (623/udp) и веб (443/tcp)"), state: "wait" },
  { key: "ipmi", title: t("IPMI"), detail: t("вход и права администратора"), state: "wait" },
  { key: "web", title: t("Веб-интерфейс"), detail: t("вход по той же учётке"), state: "wait" },
  { key: "board", title: t("Плата"), detail: t("модель и серийный номер"), state: "wait" },
  { key: "clock", title: t("Часы"), detail: t("расхождение с панелью"), state: "wait" },
];

interface Props {
  target: Target;
  onBack: () => void;
  onDone: (c: SetupCheck) => void;
}

/** Шаг 3: учётка BMC; проверка идёт на глазах, сохраняем только прошедшую. */
export function AccessStep({ target, onBack, onDone }: Props) {
  const [user, setUser] = useState("");
  const [pass, setPass] = useState("");
  const [check, setCheck] = useState<SetupCheck | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const alive = useRef(true);
  useEffect(() => () => { alive.current = false; }, []);

  const run = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setCheck(null);
    try {
      await api("/api/setup/check", { method: "POST", body: { host: target.ip, user: user.trim(), password: pass } });
      let c: SetupCheck;
      do {
        await new Promise((r) => setTimeout(r, 400));
        if (!alive.current) return;
        c = await api<SetupCheck>("/api/setup/check");
        setCheck(c);
      } while (c.running);
      if (c.ok) {
        await api("/api/setup/bmc", { method: "POST", body: {} });
        await new Promise((r) => setTimeout(r, 600)); // дать увидеть последнюю галочку
        if (alive.current) onDone(c);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  const steps = check?.steps?.length ? check.steps : BLANK;
  return (
    <form onSubmit={(e) => void run(e)}>
      <div className={styles.body}>
        <h1 id="setup-title" className={styles.title}>{t("Доступ к BMC")}</h1>
        <p className={styles.lead}>
          {t("Учётка, через которую панель работает с контроллером: нужна с правами администратора. Пароль хранится только на машине панели.")}
        </p>
        <div className={styles.cols}>
          <div className={styles.form}>
            <div className={styles.target}>
              <span className={styles.targetIp}>{target.ip}</span>
              <span className="muted" style={{ fontSize: 12 }}>{[target.name, target.mac].filter(Boolean).join(" · ") || t("адрес вручную")}</span>
            </div>
            <Field label={t("Пользователь BMC")}>
              <input autoComplete="off" autoFocus value={user} disabled={busy} onChange={(e) => setUser(e.target.value)} />
            </Field>
            <Field label={t("Пароль")}>
              <PasswordInput autoComplete="off" value={pass} disabled={busy} onChange={(e) => setPass(e.target.value)} />
            </Field>
            {error && <div role="alert" className={styles.error}>{error}</div>}
            {check && !check.running && !check.ok && (
              <div role="alert" className={styles.error}>{t("Поправьте учётку или адрес и проверьте ещё раз.")}</div>
            )}
          </div>
          <CheckList steps={steps} running={!!check?.running || busy} seconds={check?.seconds} />
        </div>
      </div>
      <div className={styles.foot}>
        <Button disabled={busy} onClick={onBack}>{t("Назад")}</Button>
        <Button type="submit" variant="primary" disabled={busy || !user.trim() || !pass}>
          {busy ? t("Проверяем…") : t("Проверить и сохранить")}
        </Button>
      </div>
    </form>
  );
}
