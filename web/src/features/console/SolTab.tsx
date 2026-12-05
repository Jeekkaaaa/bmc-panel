import { useRef } from "react";
import { Banner, Button, Panel } from "@/shared/ui";
import { useSolSession } from "./useSolSession";
import { useTerminal } from "./useTerminal";
import { t } from "./i18n";
import styles from "./Console.module.css";

const PHASE_TEXT = { idle: t("Отключено"), connecting: t("Подключение…"), open: t("Подключено") } as const;

export function SolTab() {
  const host = useRef<HTMLDivElement>(null);
  const term = useTerminal(host);
  const sol = useSolSession(term);
  const open = sol.phase === "open";

  return (
    <Panel
      title={t("Текстовая консоль (SOL)")}
      actions={
        <>
          <span className={styles.phase} aria-live="polite">{PHASE_TEXT[sol.phase]}</span>
          <Button variant="primary" small disabled={sol.phase !== "idle" || !term} onClick={sol.connect}>{t("Подключить")}</Button>
          <Button small disabled={sol.phase === "idle"} onClick={sol.disconnect}>{t("Отключить")}</Button>
          <Button small disabled={!open} onClick={sol.sendBreak} title={t("Отправляет перевод строки и ~B, как эскейп ipmitool")}>{t("Отправить Break")}</Button>
          <Button small disabled={!term} onClick={() => term?.clear()}>{t("Очистить")}</Button>
        </>
      }
      footer={<span className="muted" style={{ fontSize: 12 }}>{t("Консоль одна на панель: во второй вкладке она не откроется. Нажатия уходят на сервер, когда фокус в окне терминала.")}</span>}
    >
      {sol.message && <div className={styles.banner}><Banner tone={sol.message.startsWith(t("Отключено")) ? "info" : "warn"}>{sol.message}</Banner></div>}
      <div className={styles.screen}><div ref={host} className={styles.term} /></div>
    </Panel>
  );
}
