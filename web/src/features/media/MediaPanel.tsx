import { useRef, useState } from "react";
import type { MediaView } from "@/shared/api/types";
import { formatSize } from "@/shared/format/numbers";
import { formatDateTime } from "@/shared/format/dates";
import { Banner, Button, ConfirmDialog, DataState, Panel, Table } from "@/shared/ui";
import { apiDelete, apiUpload } from "@/platform/api/client";
import { useApiData } from "@/platform/polling/useApiData";
import styles from "./Media.module.css";
import { t } from "./i18n";

/** Образы ISO в папке панели: их BMC подключает с общей папки, или JViewer — через окно Virtual Media. */
/** shareOn — в BMC настроена папка панели, и выше есть блок «Приводы». */
export function MediaPanel({ shareOn }: { shareOn: boolean }) {
  const { data, error, loading, reload } = useApiData<MediaView>("/api/media");
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const upload = async (file: File) => {
    setFailed(null);
    setProgress(0);
    try {
      await apiUpload(`/api/media/${encodeURIComponent(file.name)}`, file, setProgress);
    } catch (e) {
      setFailed(e instanceof Error ? e.message : String(e));
    } finally {
      setProgress(null);
      reload();
    }
  };

  const remove = async () => {
    if (!removing) return;
    setBusy(true);
    try {
      await apiDelete(`/api/media/${encodeURIComponent(removing)}`);
      setRemoving(null);
    } catch (e) {
      setFailed(e instanceof Error ? e.message : String(e));
      setRemoving(null);
    } finally {
      setBusy(false);
      reload();
    }
  };

  return (
    <Panel
      title={t("Образы дисков")}
      actions={
        <>
          <input
            ref={input} type="file" accept=".iso,.img,.ima" hidden
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }}
          />
          <Button small variant="primary" disabled={progress !== null} onClick={() => input.current?.click()}>
            {progress === null ? t("Загрузить ISO…") : t("Загрузка {p}%", { p: progress })}
          </Button>
        </>
      }
      footer={
        <span className="muted" style={{ fontSize: 12, lineHeight: 1.5 }}>
          {t("Файлы лежат на машине панели в")} <span className="mono">{data?.dir ?? "…"}</span>. {shareOn
            ? t("BMC видит их сам: подключайте в «Приводах» выше.")
            : t("Чтобы BMC их видел, включите папку панели в блоке «Общая папка с образами» выше.")} {t("Сервер видит образ как USB-привод; загрузиться с него — CD/DVD в «Загрузке».")}
        </span>
      }
    >
      <DataState loading={loading} error={error} hasData={!!data} />
      {failed && <div className={styles.banner}><Banner tone="warn">{failed}</Banner></div>}
      {data && data.files.length === 0 && <div className={styles.empty}><span className="muted">{t("Образов нет.")}</span></div>}
      {data && data.files.length > 0 && (
        <Table>
          <thead><tr><th>{t("Файл")}</th><th>{t("Размер")}</th><th>{t("Загружен")}</th><th /></tr></thead>
          <tbody>
            {data.files.map((f) => (
              <tr key={f.name}>
                <td className="mono">{f.name}</td>
                <td className="mono">{formatSize(f.size)}</td>
                <td>{formatDateTime(f.modified)}</td>
                <td style={{ textAlign: "right" }}><Button small onClick={() => setRemoving(f.name)}>{t("Удалить")}</Button></td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {removing && (
        <ConfirmDialog
          title={t("Удалить образ?")}
          text={t("Файл {name} будет удалён с машины панели.", { name: removing })}
          consequences={t("Если образ сейчас подключён к серверу, привод пропадёт.")}
          okLabel={t("Удалить")}
          danger
          busy={busy}
          error={null}
          onConfirm={() => void remove()}
          onCancel={() => setRemoving(null)}
        />
      )}
    </Panel>
  );
}
