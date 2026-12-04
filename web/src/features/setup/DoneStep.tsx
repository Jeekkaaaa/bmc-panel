import { useState } from "react";
import { Button, Field, StatusIcon, Table } from "@/shared/ui";
import { api } from "@/platform/api/client";
import type { SetupCheck } from "@/shared/api/types";
import { useSession } from "@/platform/session/SessionProvider";
import type { Target } from "./SearchStep";
import { suggestName } from "./setup";
import styles from "./Setup.module.css";

/** Шаг 4: что получилось и что панель дальше делает сама. */
export function DoneStep({ target, check }: { target: Target; check: SetupCheck }) {
  const { user, reloadSetup, setServerName } = useSession();
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(suggestName(check.info.product));
  const [error, setError] = useState<string | null>(null);
  const finish = async () => {
    setBusy(true);
    setError(null);
    try {
      await api("/api/server", { method: "PUT", body: { name: name.trim() } });
      setServerName(name.trim());
      await reloadSetup();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setBusy(false);
    }
  };
  const warns = (check.steps ?? []).filter((s) => s.state === "warn");
  const mac = check.info.mac || target.mac;
  const tasks: [string, string][] = [
    ["Опрос датчиков и питания", "история хранится у панели"],
    ["Журнал входов в BMC", "BMC стирает его при перезапуске, панель хранит у себя"],
    ["Копия настроек BMC раз в сутки", "сохраняется, только если что-то изменилось"],
    ...(mac ? [["Поиск BMC, если сменится адрес", `по MAC ${mac}`] as [string, string]] : []),
  ];
  return (
    <>
      <div className={styles.body}>
        <h1 id="setup-title" className={styles.title}>Панель настроена</h1>
        <p className={styles.lead}>
          {check.info.product ? `${check.info.product} на связи.` : "BMC на связи."}
          {warns.length === 1 ? " Есть одно замечание, работе оно не мешает." : warns.length > 1 ? ` Есть замечания (${warns.length}), работе они не мешают.` : ""}
        </p>
        <div className={styles.cols}>
          <div className={styles.form}>
          <Field label="Как назвать сервер" hint="видно в шапке и во вкладке; его же вводят, чтобы снять питание">
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </Field>
          {error && <div role="alert" className={styles.error}>{error}</div>}
          <Table kv>
            <tbody>
              <tr><th>Учётка панели</th><td className="mono">{user}</td></tr>
              <tr><th>BMC</th><td className="mono">{target.ip}</td></tr>
              <tr><th>Учётка BMC</th><td className="mono">{check.user}</td></tr>
              {check.info.serial && <tr><th>Серийный номер</th><td className="mono">{check.info.serial}</td></tr>}
              {mac && <tr><th>MAC BMC</th><td className="mono">{mac}</td></tr>}
            </tbody>
          </Table>
          </div>
          <div className={styles.done}>
            <span className="muted" style={{ fontSize: 12 }}>Что панель делает сама</span>
            <div className={styles.tasks}>
              {tasks.map(([t, d]) => (
                <div key={t} className={styles.task}>
                  <StatusIcon status="ok" />
                  <div><div>{t}</div><div className="muted" style={{ fontSize: 12 }}>{d}</div></div>
                </div>
              ))}
              {warns.map((w) => (
                <div key={w.key} className={styles.task}>
                  <StatusIcon status="warn" />
                  <div><div>{w.title}</div><div className="muted" style={{ fontSize: 12 }}>{w.detail}</div></div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className={styles.foot}>
        <span className={styles.footNote}>Всё это меняется потом в «Настройке»</span>
        <Button variant="primary" disabled={busy || !name.trim()} onClick={() => void finish()}>Открыть панель</Button>
      </div>
    </>
  );
}
