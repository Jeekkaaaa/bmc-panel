import type { AccountSession } from "@/shared/api/types";
import { formatDateTime } from "@/shared/format/dates";
import { Button, Panel, Table, useToast } from "@/shared/ui";
import { apiDelete } from "@/platform/api/client";
import { describeAgent } from "./agent";
import { t } from "./i18n";
import styles from "./account.module.css";

/** Где открыта панель. Чужой сеанс можно завершить, свой — кнопкой «Выйти». */
export function SessionsPanel({ sessions, onChanged }: { sessions: AccountSession[]; onChanged: () => void }) {
  const toast = useToast();
  const others = sessions.filter((s) => !s.current).length;
  const end = async (path: string, text: string) => {
    try {
      await apiDelete(path);
      toast.show(text);
    } catch (e) {
      toast.show(e instanceof Error ? e.message : String(e), true);
    } finally {
      onChanged();
    }
  };
  return (
    <Panel
      title={t("Сеансы")}
      actions={<Button small disabled={others === 0} onClick={() => void end("/api/account/sessions", t("Остальные сеансы завершены"))}>{t("Завершить все, кроме этого")}</Button>}
    >
      <Table>
        <thead><tr><th>{t("Браузер")}</th><th>{t("Адрес")}</th><th>{t("Вход")}</th><th><span className="visually-hidden">{t("Действие")}</span></th></tr></thead>
        <tbody>
          {sessions.map((s) => (
            <tr key={s.id}>
              <td title={s.agent || undefined}>{describeAgent(s.agent)}</td>
              <td className="mono">{s.ip || "—"}</td>
              <td>{s.created ? formatDateTime(s.created) : "—"}</td>
              <td style={{ textAlign: "right" }}>
                {s.current
                  ? <span className={styles.on}>{t("этот браузер")}</span>
                  : <Button small onClick={() => void end(`/api/account/sessions/${s.id}`, t("Сеанс завершён"))}>{t("Завершить")}</Button>}
              </td>
            </tr>
          ))}
        </tbody>
      </Table>
      <div className={styles.note}>{t("Сеанс живёт 12 часов после входа. Смена пароля завершает все сеансы, кроме этого.")}</div>
    </Panel>
  );
}
