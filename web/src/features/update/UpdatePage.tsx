import { useEffect, useState } from "react";
import type { UpdateInfo } from "@/shared/api/types";
import { formatDateTime } from "@/shared/format/dates";
import { Banner, Button, ConfirmDialog, DataState, Field, PageHeader, Panel, Table } from "@/shared/ui";
import { api, apiGet, apiPost, apiPut } from "@/platform/api/client";
import { useApiData } from "@/platform/polling/useApiData";
import { updateBusy, updatePercent, updateStatusText } from "./update";
import { t } from "./i18n";

/** Новые выпуски панели: что стоит, что вышло, обновление по кнопке. */
export function UpdatePage() {
  const [fast, setFast] = useState(false);
  const info = useApiData<UpdateInfo>("/api/update", { interval: fast ? 1000 : 60_000 });
  const u = info.data;
  const busy = updateBusy(u);
  const [ask, setAsk] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [restarting, setRestarting] = useState(false);

  useEffect(() => { if (u) setFast(busy); }, [busy, u]);

  // Перезапуск: ждём, пока панель поднимется уже новой версией, и перезагружаем страницу с новым интерфейсом.
  useEffect(() => {
    if (!target || !(restarting || u?.state === "restarting")) return;
    const timer = window.setInterval(() => {
      void apiGet<UpdateInfo>("/api/update").then((n) => {
        if (n.current === target) window.location.reload();
      }).catch(() => setRestarting(true));
    }, 1500);
    return () => window.clearInterval(timer);
  }, [target, restarting, u?.state]);

  const run = async (fn: () => Promise<unknown>) => {
    setPending(true);
    setError(null);
    try { await fn(); info.reload(); } catch (e) { setError(e instanceof Error ? e.message : String(e)); } finally { setPending(false); }
  };

  const install = () => void run(async () => {
    if (!u?.latest) return;
    await apiPost("/api/update/install", { version: u.latest.version });
    setTarget(u.latest.version);
    setAsk(false);
    setFast(true);
  });

  return (
    <>
      <PageHeader path={t("Панель / Обновление")} title={t("Обновление")} />
      <DataState loading={info.loading} error={restarting ? null : info.error} hasData={!!u} />
      {u && (
        <Panel
          title={t("Версия")}
          actions={
            <>
              <Button small disabled={pending || busy || u.dev} onClick={() => void run(() => api("/api/update/check", { method: "POST", body: {} }))}>
                {t("Проверить сейчас")}
              </Button>
              {u.available && u.latest && (
                <Button small variant="primary" disabled={pending || busy} onClick={() => { setError(null); setAsk(true); }}>
                  {t("Обновить до {version}", { version: u.latest.version })}
                </Button>
              )}
            </>
          }
          footer={
            <Field inline label={t("Проверять новые выпуски раз в 6 часов")}>
              <input type="checkbox" checked={u.auto} disabled={pending} onChange={(e) => void run(() => apiPut("/api/update/auto", { auto: e.target.checked }))} />
            </Field>
          }
        >
          <div style={{ padding: "10px 14px", display: "grid", gap: 8 }}>
            <Banner tone={u.state === "failed" || (!!u.error && !u.available) ? "warn" : "info"}>
              {restarting ? t("Панель перезапускается…") : updateStatusText(u)}
            </Banner>
            {u.state === "downloading" && u.total > 0 && (
              <div style={{ height: 4, background: "var(--border)", borderRadius: 2, overflow: "hidden" }}>
                <div style={{ width: `${updatePercent(u)}%`, height: "100%", background: "var(--accent)", transition: "width 0.3s linear" }} />
              </div>
            )}
            {error && !ask && <Banner tone="warn">{error}</Banner>}
          </div>
          <Table kv>
            <tbody>
              <tr><th>{t("Установлена")}</th><td className="mono">{u.current}</td></tr>
              <tr><th>{t("Последний выпуск")}</th><td className="mono">{u.latest ? u.latest.version : "—"}{u.latest?.published ? <span className="muted"> · {formatDateTime(u.latest.published)}</span> : null}</td></tr>
              <tr><th>{t("Проверено")}</th><td className="mono">{u.checked ? formatDateTime(u.checked) : t("ещё нет")}</td></tr>
            </tbody>
          </Table>
        </Panel>
      )}
      {u?.latest && u.available && (
        <Panel title={t("Что нового в {version}", { version: u.latest.version })} actions={u.latest.url ? <a href={u.latest.url} target="_blank" rel="noreferrer">{t("Страница выпуска")}</a> : undefined}>
          <div style={{ padding: 14, whiteSpace: "pre-wrap", lineHeight: 1.5, maxWidth: "80ch" }}>{u.latest.notes || t("Описания нет.")}</div>
        </Panel>
      )}
      {ask && u?.latest && (
        <ConfirmDialog
          title={t("Обновить панель до {version}?", { version: u.latest.version })}
          text={t("Панель скачает выпуск, сверит контрольную сумму, проверит, что новый файл запускается, и перезапустится.")}
          consequences={t("Страница пропадёт секунд на десять, открытый экран KVM и консоль оборвутся. Сервер и BMC это не затрагивает. Если что-то пойдёт не так, останется прежняя версия.")}
          okLabel={t("Обновить")}
          busy={pending}
          error={error}
          onConfirm={install}
          onCancel={() => setAsk(false)}
        />
      )}
    </>
  );
}
