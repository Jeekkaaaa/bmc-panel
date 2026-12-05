import { useState } from "react";
import { Button, Panel } from "@/shared/ui";
import { TotpDisableDialog } from "./TotpDisableDialog";
import { TotpEnableDialog } from "./TotpEnableDialog";
import styles from "./account.module.css";

/** Одноразовые коды: состояние, включение в окне с QR, выключение паролем и кодом. */
export function TotpPanel({ on, fromEnv, onChanged }: { on: boolean; fromEnv: boolean; onChanged: () => void }) {
  const [dialog, setDialog] = useState<"enable" | "disable" | null>(null);
  const close = (changed: boolean) => { setDialog(null); if (changed) onChanged(); };
  return (
    <Panel
      title="Одноразовые коды"
      actions={
        <>
          <span className={on ? styles.on : styles.badge}>{on ? "включены" : "выключены"}</span>
          {!fromEnv && (on
            ? <Button small variant="danger" onClick={() => setDialog("disable")}>Выключить…</Button>
            : <Button small variant="primary" onClick={() => setDialog("enable")}>Включить</Button>)}
        </>
      }
    >
      <div className={styles.body}>
        <p className={styles.text}>
          {on
            ? "При входе, кроме пароля, спрашивается шестизначный код из приложения на телефоне."
            : "Кроме пароля, при входе будет нужен шестизначный код из приложения на телефоне (Google Authenticator, Aegis, 2FAS и подобные). Один пароль без телефона в панель уже не пустит."}
        </p>
        {fromEnv && <p className={styles.text}>Коды заданы в файле настроек службы (<span className="mono">PANEL_TOTP_SECRET</span>): включают и выключают их там.</p>}
      </div>
      {dialog === "enable" && <TotpEnableDialog onClose={close} />}
      {dialog === "disable" && <TotpDisableDialog onClose={close} />}
    </Panel>
  );
}
