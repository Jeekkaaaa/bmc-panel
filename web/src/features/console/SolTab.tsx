import { useRef } from "react";
import { Banner, Button, Panel } from "@/shared/ui";
import { useSolSession } from "./useSolSession";
import { useTerminal } from "./useTerminal";
import styles from "./Console.module.css";

const PHASE_TEXT = { idle: "Отключено", connecting: "Подключение…", open: "Подключено" } as const;

export function SolTab() {
  const host = useRef<HTMLDivElement>(null);
  const term = useTerminal(host);
  const sol = useSolSession(term);
  const open = sol.phase === "open";

  return (
    <Panel
      title="Текстовая консоль (SOL)"
      actions={
        <>
          <span className={styles.phase} aria-live="polite">{PHASE_TEXT[sol.phase]}</span>
          <Button variant="primary" small disabled={sol.phase !== "idle" || !term} onClick={sol.connect}>Подключить</Button>
          <Button small disabled={sol.phase === "idle"} onClick={sol.disconnect}>Отключить</Button>
          <Button small disabled={!open} onClick={sol.sendBreak} title="Отправляет перевод строки и ~B, как эскейп ipmitool">Отправить Break</Button>
          <Button small disabled={!term} onClick={() => term?.clear()}>Очистить</Button>
        </>
      }
      footer={<span className="muted" style={{ fontSize: 12 }}>Консоль одна на панель: во второй вкладке она не откроется. Нажатия уходят на сервер, когда фокус в окне терминала.</span>}
    >
      {sol.message && <div className={styles.banner}><Banner tone={sol.message.startsWith("Отключено") ? "info" : "warn"}>{sol.message}</Banner></div>}
      <div className={styles.screen}><div ref={host} className={styles.term} /></div>
    </Panel>
  );
}
