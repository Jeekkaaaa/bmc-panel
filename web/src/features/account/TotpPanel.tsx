import { useState } from "react";
import { Button, Panel } from "@/shared/ui";
import { TotpDisableDialog } from "./TotpDisableDialog";
import { TotpEnableDialog } from "./TotpEnableDialog";
import { t } from "./i18n";
import styles from "./account.module.css";

/** Одноразовые коды: состояние, включение в окне с QR, выключение паролем и кодом. */
export function TotpPanel({ on, fromEnv, onChanged }: { on: boolean; fromEnv: boolean; onChanged: () => void }) {
  const [dialog, setDialog] = useState<"enable" | "disable" | null>(null);
  const close = (changed: boolean) => { setDialog(null); if (changed) onChanged(); };
  return (
    <Panel
      title={t("Одноразовые коды")}
      actions={
        <>
          <span className={on ? styles.on : styles.badge}>{on ? t("включены") : t("выключены")}</span>
          {!fromEnv && (on
            ? <Button small variant="caution" onClick={() => setDialog("disable")}>{t("Выключить…")}</Button>
            : <Button small variant="primary" onClick={() => setDialog("enable")}>{t("Включить")}</Button>)}
        </>
      }
    >
      <div className={styles.body}>
        <p className={styles.text}>
          {on
            ? t("При входе, кроме пароля, спрашивается шестизначный код из приложения на телефоне.")
            : t("Кроме пароля, при входе будет нужен шестизначный код из приложения на телефоне (Google Authenticator, Aegis, 2FAS и подобные). Один пароль без телефона в панель уже не пустит.")}
        </p>
        {fromEnv && <p className={styles.text}>{t("Коды заданы в файле настроек службы (")}<span className="mono">PANEL_TOTP_SECRET</span>{t("): включают и выключают их там.")}</p>}
      </div>
      {dialog === "enable" && <TotpEnableDialog onClose={close} />}
      {dialog === "disable" && <TotpDisableDialog onClose={close} />}
    </Panel>
  );
}
