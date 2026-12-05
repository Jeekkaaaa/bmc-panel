import { useState } from "react";
import { Button, Field, StatusIcon, Table } from "@/shared/ui";
import { api } from "@/platform/api/client";
import type { SetupCheck } from "@/shared/api/types";
import { useSession } from "@/platform/session/SessionProvider";
import type { Target } from "./SearchStep";
import { t } from "./i18n";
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
    [t("Опрос датчиков и питания"), t("история хранится у панели")],
    [t("Журнал входов в BMC"), t("BMC стирает его при перезапуске, панель хранит у себя")],
    [t("Копия настроек BMC раз в сутки"), t("сохраняется, только если что-то изменилось")],
    ...(mac ? [[t("Поиск BMC, если сменится адрес"), t("по MAC {mac}", { mac })] as [string, string]] : []),
  ];
  return (
    <>
      <div className={styles.body}>
        <h1 id="setup-title" className={styles.title}>{t("Панель настроена")}</h1>
        <p className={styles.lead}>
          {check.info.product ? t("{product} на связи.", { product: check.info.product }) : t("BMC на связи.")}
          {warns.length === 1 ? t(" Есть одно замечание, работе оно не мешает.") : warns.length > 1 ? t(" Есть замечания ({n}), работе они не мешают.", { n: warns.length }) : ""}
        </p>
        <div className={styles.cols}>
          <div className={styles.form}>
          <Field label={t("Как назвать сервер")} hint={t("видно в шапке и во вкладке; его же вводят, чтобы снять питание")}>
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} />
          </Field>
          {error && <div role="alert" className={styles.error}>{error}</div>}
          <Table kv>
            <tbody>
              <tr><th>{t("Учётка панели")}</th><td className="mono">{user}</td></tr>
              <tr><th>BMC</th><td className="mono">{target.ip}</td></tr>
              <tr><th>{t("Учётка BMC")}</th><td className="mono">{check.user}</td></tr>
              {check.info.serial && <tr><th>{t("Серийный номер")}</th><td className="mono">{check.info.serial}</td></tr>}
              {mac && <tr><th>{t("MAC BMC")}</th><td className="mono">{mac}</td></tr>}
            </tbody>
          </Table>
          </div>
          <div className={styles.done}>
            <span className="muted" style={{ fontSize: 12 }}>{t("Что панель делает сама")}</span>
            <div className={styles.tasks}>
              {tasks.map(([title, d]) => (
                <div key={title} className={styles.task}>
                  <StatusIcon status="ok" />
                  <div><div>{title}</div><div className="muted" style={{ fontSize: 12 }}>{d}</div></div>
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
        <span className={styles.footNote}>{t("Всё это меняется потом в «Настройке»")}</span>
        <Button variant="primary" disabled={busy || !name.trim()} onClick={() => void finish()}>{t("Открыть панель")}</Button>
      </div>
    </>
  );
}
