import { Button, Panel } from "@/shared/ui";
import { POWER_ACTIONS } from "./actions";
import { PowerDialog } from "./PowerDialog";
import { usePowerController } from "./usePowerController";
import styles from "./PowerActions.module.css";

/** Блок действий с питанием (тот же набор, что в меню, для страницы «Питание и напряжения»). */
export function PowerActions() {
  const c = usePowerController();
  return (
    <Panel title="Действия с питанием" padded>
      <div className={styles.grid}>
        {POWER_ACTIONS.map((a) => (
          <div key={a.key} className={styles.row}>
            <div>
              <div>{a.title}</div>
              <div className={styles.hint}>{a.key === "on" && c.isOn ? "сервер уже включён" : a.hint}</div>
            </div>
            <Button variant={a.danger ? "danger" : "default"} small disabled={a.key === "on" && c.isOn} onClick={() => c.open(a.key)}>
              {a.emergency ? `${a.title}…` : a.title}
            </Button>
          </div>
        ))}
        <div className={styles.row}>
          <div><div>Маяк</div><div className={styles.hint}>мигает 60 секунд</div></div>
          <Button small onClick={() => void c.identify(60)}>Помигать</Button>
        </div>
      </div>
      <PowerDialog c={c} />
    </Panel>
  );
}
