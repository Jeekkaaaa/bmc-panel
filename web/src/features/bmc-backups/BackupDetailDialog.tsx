import type { ConfigBackupDetail } from "@/shared/api/types";
import { formatDateTime } from "@/shared/format/dates";
import { Banner, Button, DataState, Dialog } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { CHANGE_LABEL, KIND_LABEL, formatSize, sectionCounts } from "./backups";

/** Состав копии и чем она отличается от предыдущей. Содержимое файлов не показываем: там пароли. */
export function BackupDetailDialog({ id, onClose }: { id: number; onClose: () => void }) {
  const d = useApiData<ConfigBackupDetail>(`/api/bmc/backups/${id}`);
  const b = d.data;
  return (
    <Dialog title={`Копия №${id}`} onClose={onClose} width={560} footer={<Button onClick={onClose}>Закрыть</Button>}>
      <DataState loading={d.loading} error={d.error} hasData={!!b} />
      {b && (
        <>
          <span className="muted">
            {formatDateTime(b.time)} · {KIND_LABEL[b.kind] ?? b.kind}
            {b.user ? ` · ${b.user}` : ""} · {formatSize(b.size)}
            {b.version ? ` · формат ${b.version}` : ""}
          </span>
          {b.parseError && <Banner tone="warn">Файл не разобран: {b.parseError}</Banner>}
          {!b.parseError && (
            <>
              <strong>Что изменилось</strong>
              {b.prevId === 0 && <span className="muted">Это самая старая копия, сравнивать не с чем.</span>}
              {b.prevId !== 0 && b.changes.length === 0 && (
                <span className="muted">Настройки те же, что в копии №{b.prevId}.</span>
              )}
              {b.changes.length > 0 && (
                <>
                  <span className="muted">По сравнению с копией №{b.prevId}:</span>
                  <ul style={{ margin: 0, paddingLeft: 18, display: "grid", gap: 2 }}>
                    {b.changes.map((c) => (
                      <li key={c.name}>
                        {c.section}: <span className="mono">{c.name}</span> <span className="muted">({CHANGE_LABEL[c.kind]})</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
              <strong>Что внутри</strong>
              <span className="muted">
                {b.files.length} файлов:{" "}
                {sectionCounts(b.files).map((s, i) => (
                  <span key={s.section}>{i > 0 && "; "}{s.section} — {s.count}</span>
                ))}
                .
              </span>
            </>
          )}
        </>
      )}
    </Dialog>
  );
}
