import { useCallback, useEffect, useState } from "react";
import { Button, Field, Table } from "@/shared/ui";
import type { SetupScan } from "@/shared/api/types";
import { api } from "@/platform/api/client";
import { candidateKind, isIPv4, scanPercent } from "./setup";
import { t } from "./i18n";
import styles from "./Setup.module.css";

export interface Target {
  ip: string;
  name?: string;
  mac?: string;
}

interface Props {
  subnets: string[];
  picked: Target | null;
  onPick: (t: Target) => void;
}

/** Шаг 2: поиск BMC по подсетям; выбор из найденного или адрес вручную. */
export function SearchStep({ subnets, picked, onPick }: Props) {
  const [scan, setScan] = useState<SetupScan | null>(null);
  const [sel, setSel] = useState<string>(picked?.ip ?? "");
  const [manual, setManual] = useState("");
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const s = await api<SetupScan>("/api/setup/scan");
      setScan(s);
      return s;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    }
  }, []);

  const start = useCallback(async () => {
    setError(null);
    try {
      await api("/api/setup/scan", { method: "POST", body: {} });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    }
  }, [load]);

  // При входе на шаг: если поиска ещё не было — начать.
  useEffect(() => {
    void load().then((s) => { if (s && !s.running && s.total === 0) void start(); });
  }, [load, start]);

  useEffect(() => {
    if (!scan?.running) return;
    const t = window.setInterval(() => void load(), 500);
    return () => window.clearInterval(t);
  }, [scan?.running, load]);

  const found = scan?.found ?? [];
  const firstIp = found[0]?.ip;
  useEffect(() => {
    if (!sel && firstIp) setSel(firstIp);
  }, [firstIp, sel]);

  const chosen = found.find((c) => c.ip === sel);
  const next = () => {
    if (chosen) onPick({ ip: chosen.ip, name: candidateKind(chosen).name, mac: chosen.mac || undefined });
  };
  const nets = (scan?.subnets?.length ? scan.subnets : subnets).join(" · ");

  return (
    <>
      <div className={styles.body}>
        <h1 id="setup-title" className={styles.title}>{t("Найдите BMC сервера")}</h1>
        <p className={styles.lead}>
          {t("Панель опрашивает подсети по IPMI (порт 623) и узнаёт контроллеры по ответу. Выберите свой — по адресу или MAC с наклейки на плате.")}
        </p>
        <div className={styles.scanBar} aria-live="polite">
          <span className="mono">{nets || t("подсети не заданы")}</span>
          <div className={styles.scanTrack}><div className={styles.scanFill} style={{ width: `${scanPercent(scan)}%` }} /></div>
          <span className="mono">{scan?.total ? t("{done} из {total}", { done: scan.done, total: scan.total }) : ""}</span>
          {scan?.running
            ? <Button small onClick={() => void api("/api/setup/scan", { method: "DELETE" }).then(load)}>{t("Остановить")}</Button>
            : <Button small onClick={() => void start()}>{t("Искать заново")}</Button>}
        </div>
        {scan?.error && <div className={styles.error}>{scan.error}</div>}
        {error && <div role="alert" className={styles.error}>{error}</div>}

        <Table>
          <thead>
            <tr><th style={{ width: 28 }} aria-label={t("Выбор")} /><th>{t("Адрес")}</th><th>{t("MAC")}</th><th>{t("Что это")}</th><th>{t("Ответ")}</th></tr>
          </thead>
          <tbody>
            {found.length === 0 && (
              <tr><td colSpan={5} className="muted">{scan?.running ? t("Ищем…") : t("Ничего не нашлось. Проверьте, что IPMI по сети включён, или введите адрес ниже.")}</td></tr>
            )}
            {found.map((c) => {
              const k = candidateKind(c);
              return (
                <tr key={c.ip} className={`${styles.pick} ${c.ip === sel ? styles.picked : ""}`} onClick={() => setSel(c.ip)}>
                  <td><input type="radio" name="bmc" aria-label={c.ip} checked={c.ip === sel} onChange={() => setSel(c.ip)} /></td>
                  <td className="mono">{c.ip}</td>
                  <td className="mono muted">{c.mac || "—"}</td>
                  <td>{k.name}<div className="muted" style={{ fontSize: 12 }}>{k.note}</div></td>
                  <td className="mono">{t("{n} мс", { n: c.ms })}</td>
                </tr>
              );
            })}
          </tbody>
        </Table>
        {found.some((c) => !c.mac) && (
          <span className={styles.footNote}>{t("MAC не виден, когда BMC в другой сети: панель узнает его после входа.")}</span>
        )}

        <form
          className={styles.manual}
          onSubmit={(e) => { e.preventDefault(); if (isIPv4(manual)) onPick({ ip: manual.trim() }); }}
        >
          <Field label={t("Нет в списке? Адрес вручную")}>
            <input className="mono" placeholder="192.168.1.20" value={manual} onChange={(e) => setManual(e.target.value)} />
          </Field>
          <Button type="submit" disabled={!isIPv4(manual)}>{t("Дальше с этим адресом")}</Button>
        </form>
      </div>
      <div className={styles.foot}>
        <span className={styles.footNote}>{t("Поиск по двум подсетям занимает до минуты")}</span>
        <Button variant="primary" disabled={!chosen} onClick={next}>{chosen ? t("Дальше: {ip}", { ip: chosen.ip }) : t("Выберите BMC")}</Button>
      </div>
    </>
  );
}
