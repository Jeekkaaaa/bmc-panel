import { useEffect, useRef, useState } from "react";
import type { ConfigBackupInfo, ConfigBackupsView } from "@/shared/api/types";
import { apiUrl } from "@/shared/config/base";
import { formatDateTime } from "@/shared/format/dates";
import { Banner, Button, ConfirmDialog, DataState, PageHeader, Panel, Table, useToast } from "@/shared/ui";
import { apiDelete, apiPost, apiUpload } from "@/platform/api/client";
import { useApiData } from "@/platform/polling/useApiData";
import { BackupDetailDialog } from "./BackupDetailDialog";
import { KIND_LABEL, formatSize, taskRunning, taskText } from "./backups";
import { useSession } from "@/platform/session/SessionProvider";
import { t } from "./i18n";

type Ask = { kind: "restore" | "delete"; item: ConfigBackupInfo } | null;

export function BackupsPage() {
  const { serverName } = useSession();
  const toast = useToast();
  const [fast, setFast] = useState(false);
  const list = useApiData<ConfigBackupsView>("/api/bmc/backups", { interval: fast ? 2000 : 30_000 });
  const running = taskRunning(list.data?.task);
  useEffect(() => { if (list.data) setFast(running); }, [running, list.data]);
  const [detail, setDetail] = useState<number | null>(null);
  const [ask, setAsk] = useState<Ask>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [upload, setUpload] = useState<number | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const run = async (fn: () => Promise<unknown>, ok?: string) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      setAsk(null);
      if (ok) toast.show(ok);
      setFast(true);
      list.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const importFile = async (f: File) => {
    setError(null);
    setUpload(0);
    try {
      await apiUpload("/api/bmc/backups/import", f, setUpload);
      toast.show(t("Файл копии сохранён в панели"));
      list.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setUpload(null);
    }
  };

  const task = list.data?.task;
  return (
    <>
      <PageHeader path={t("BMC / Копии настроек")} title={t("Копии настроек")} />
      <Panel
        title={t("Копии в панели")}
        actions={
          <>
            <input
              ref={fileRef}
              type="file"
              accept=".bak"
              hidden
              onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void importFile(f); }}
            />
            <Button small disabled={upload !== null} onClick={() => fileRef.current?.click()}>
              {upload !== null ? t("Загружаю {p}%", { p: upload }) : t("Загрузить файл…")}
            </Button>
            <Button small variant="primary" disabled={running || busy} onClick={() => void run(() => apiPost("/api/bmc/backups"))}>
              {t("Сделать копию")}
            </Button>
          </>
        }
        footer={
          <span className="muted" style={{ fontSize: 12, lineHeight: 1.5 }}>
            {t("Копию собирает сам BMC: сеть, службы, пользователи, NTP, IPMI, оповещения, журналы.")}{" "}
            {t("Раз в {h} ч панель сверяет настройки и сохраняет копию, только если они изменились", { h: list.data?.autoEveryHours ?? 24 })}
            {list.data?.autoChecked && <> {t("(последний раз {time})", { time: formatDateTime(list.data.autoChecked) })}</>}.{" "}
            {t("Хранятся 30 автоматических копий, 10 копий перед восстановлением и все сделанные вручную.")}{" "}
            {t("В файле есть зашифрованные пароли учёток BMC: храните скачанные копии как пароли.")}
          </span>
        }
      >
        <DataState loading={list.loading} error={list.error} hasData={!!list.data} />
        {(task || error) && (
          <div style={{ padding: "10px 14px", display: "grid", gap: 8 }}>
            {task && (
              <Banner tone={task.error ? "warn" : "info"}>{taskText(task)}</Banner>
            )}
            {error && !ask && <Banner tone="warn">{error}</Banner>}
          </div>
        )}
        {list.data && (
          <Table>
            <thead>
              <tr><th>№</th><th>{t("Когда")}</th><th>{t("Откуда")}</th><th>{t("Настройки")}</th><th>{t("Размер")}</th><th aria-label={t("Действия")} /></tr>
            </thead>
            <tbody>
              {list.data.items.length === 0 && (
                <tr><td colSpan={6} className="muted">{t("Копий пока нет. Сделайте первую: BMC собирает её около минуты.")}</td></tr>
              )}
              {list.data.items.map((b, i) => (
                <tr key={b.id}>
                  <td className="mono">{b.id}</td>
                  <td className="mono">{formatDateTime(b.time)}</td>
                  <td>{KIND_LABEL[b.kind] ?? b.kind}{b.kind !== "auto" && b.user ? <span className="muted"> · {b.user}</span> : null}</td>
                  <td>
                    {i === list.data!.items.length - 1
                      ? <span className="muted">{t("первая")}</span>
                      : b.sameAsPrev ? <span className="muted">{t("как в предыдущей")}</span> : t("изменились")}
                  </td>
                  <td className="mono">{formatSize(b.size)}</td>
                  <td style={{ whiteSpace: "nowrap", textAlign: "right" }}>
                    <span style={{ display: "inline-flex", gap: 6 }}>
                      <Button small onClick={() => setDetail(b.id)}>{t("Состав")}</Button>
                      <Button small onClick={() => { window.location.href = apiUrl(`/api/bmc/backups/${b.id}/file`); }}>
                        {t("Скачать")}
                      </Button>
                      <Button small disabled={running} onClick={() => { setError(null); setAsk({ kind: "restore", item: b }); }}>
                        {t("Восстановить…")}
                      </Button>
                      <Button small onClick={() => { setError(null); setAsk({ kind: "delete", item: b }); }}>
                        {t("Удалить")}
                      </Button>
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>

      {detail !== null && <BackupDetailDialog id={detail} onClose={() => setDetail(null)} />}

      {ask?.kind === "restore" && (
        <ConfirmDialog
          title={t("Восстановить настройки из копии №{id}?", { id: ask.item.id })}
          text={t("Все настройки BMC заменятся теми, что были {time}: сеть, учётки и пароли, службы, NTP, оповещения.", { time: formatDateTime(ask.item.time) })}
          consequences={t("Перед этим панель сама сохранит копию текущих настроек. После восстановления BMC перезапустится: связь пропадёт на 1–3 минуты. Если в копии другой адрес BMC, панель найдёт его поиском. Сервер продолжит работать.")}
          okLabel={t("Восстановить")}
          danger
          typeToConfirm={serverName}
          busy={busy}
          error={error}
          onConfirm={() => void run(() => apiPost(`/api/bmc/backups/${ask.item.id}/restore`, { confirm: serverName }), t("Восстановление началось"))}
          onCancel={() => setAsk(null)}
        />
      )}
      {ask?.kind === "delete" && (
        <ConfirmDialog
          title={t("Удалить копию №{id}?", { id: ask.item.id })}
          text={t("Копия от {time} пропадёт из панели. Настройки самого BMC не меняются.", { time: formatDateTime(ask.item.time) })}
          okLabel={t("Удалить")}
          danger
          busy={busy}
          error={error}
          onConfirm={() => void run(() => apiDelete(`/api/bmc/backups/${ask.item.id}`), t("Копия удалена"))}
          onCancel={() => setAsk(null)}
        />
      )}
    </>
  );
}
