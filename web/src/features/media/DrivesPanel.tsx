import { useState } from "react";
import type { MediaSlot, RemoteMediaView } from "@/shared/api/types";
import { Banner, Button, Panel, Table, useToast } from "@/shared/ui";
import { apiPost } from "@/platform/api/client";
import { KIND_LABEL, imagesFor, slotText } from "./media";
import styles from "./Media.module.css";
import { t } from "./i18n";

/** Приводы BMC: какой образ подключён к серверу, подключить другой или отключить. */
export function DrivesPanel({ data, reload }: { data: RemoteMediaView; reload: () => void }) {
  const toast = useToast();
  const [pick, setPick] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const key = (s: MediaSlot) => `${s.kind}${s.index}`;
  const act = async (s: MediaSlot, start: boolean) => {
    const imgs = imagesFor(s, data.images);
    const image = pick[key(s)] ?? imgs[0]?.index ?? 0;
    setBusy(key(s));
    setError(null);
    try {
      await apiPost("/api/media/redirect", { kind: s.kind, slot: s.index, image, start });
      toast.show(start ? t("Образ подключается к серверу") : t("Привод отключён"));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
      reload();
    }
  };

  return (
    <Panel title={t("Приводы")}>
      {error && <div className={styles.banner}><Banner tone="warn">{error}</Banner></div>}
      {data.mountError && (
        <div className={styles.banner}>
          <Banner tone="warn">
            {t("BMC не открыл общую папку: проверьте адрес, путь и учётку ниже и что сервер с папкой доступен из сети BMC.")}
          </Banner>
        </div>
      )}
      <Table>
        <thead><tr><th>{t("Привод")}</th><th>{t("Состояние")}</th><th>{t("Образ")}</th><th aria-label={t("Действия")} /></tr></thead>
        <tbody>
          {data.slots.map((s) => {
            const imgs = imagesFor(s, data.images);
            const on = s.state === "active" || s.state === "starting";
            return (
              <tr key={key(s)}>
                <td>{KIND_LABEL[s.kind] ?? s.kind}{data.slots.filter((x) => x.kind === s.kind).length > 1 ? ` ${s.index + 1}` : ""}</td>
                <td className={s.state === "idle" ? "muted" : undefined} style={s.state === "error" ? { color: "var(--warn)" } : undefined}>
                  {slotText(s)}
                </td>
                <td>
                  {on ? <span className="mono">{s.image}</span> : imgs.length === 0 ? (
                    <span className="muted">{t("в папке нет подходящих образов")}</span>
                  ) : (
                    <select
                      aria-label={t("Образ для привода {kind}", { kind: KIND_LABEL[s.kind] })}
                      value={pick[key(s)] ?? imgs[0]?.index}
                      onChange={(e) => setPick({ ...pick, [key(s)]: Number(e.target.value) })}
                    >
                      {imgs.map((i) => <option key={i.index} value={i.index}>{i.name}</option>)}
                    </select>
                  )}
                </td>
                <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                  {on ? (
                    <Button small disabled={busy !== null} onClick={() => void act(s, false)}>{t("Отключить")}</Button>
                  ) : (
                    <Button small variant="primary" disabled={busy !== null || imgs.length === 0} onClick={() => void act(s, true)}>
                      {busy === key(s) ? t("Подключаю…") : t("Подключить")}
                    </Button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </Table>
    </Panel>
  );
}
