import { Button, Panel } from "@/shared/ui";
import { POWER_ACTIONS } from "./actions";
import { PowerDialog } from "./PowerDialog";
import { usePowerController } from "./usePowerController";
import styles from "./PowerActions.module.css";
import { t } from "./i18n";

/** Блок действий с питанием (тот же набор, что в меню, для страницы «Питание»). */
export function PowerActions() {
  const c = usePowerController();
  return (
    <Panel title={t("Действия с питанием")} padded>
      <div className={styles.grid}>
        {POWER_ACTIONS.map((a) => (
          <div key={a.key} className={styles.row}>
            <div>
              <div>{a.title}</div>
              <div className={styles.hint}>{a.key === "on" && c.isOn ? t("сервер уже включён") : a.hint}</div>
            </div>
            <Button variant={a.danger ? "caution" : "default"} small disabled={a.key === "on" && c.isOn} onClick={() => c.open(a.key)}>
              {a.emergency ? `${a.title}…` : a.title}
            </Button>
          </div>
        ))}
        <div className={styles.row}>
          <div><div>{t("Маяк")}</div><div className={styles.hint}>{t("индикатор на корпусе мигает 60 секунд, чтобы найти сервер в стойке")}</div></div>
          <Button small onClick={() => void c.identify(60)}>{t("Помигать")}</Button>
        </div>
      </div>
      <PowerDialog c={c} />
    </Panel>
  );
}
