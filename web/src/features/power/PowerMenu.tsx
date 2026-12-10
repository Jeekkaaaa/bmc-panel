import { Button } from "@/shared/ui";
import { useMenu } from "@/shared/ui/useMenu";
import { POWER_ACTIONS } from "./actions";
import { PowerDialog } from "./PowerDialog";
import { usePowerController } from "./usePowerController";
import styles from "./PowerMenu.module.css";
import { t } from "./i18n";

/** Кнопка «Питание» справа в шапке каждой страницы. */
export function PowerMenu() {
  const c = usePowerController();
  const { open, wrap, menuId, choose, triggerProps } = useMenu();

  const regular = POWER_ACTIONS.filter((a) => !a.emergency);
  const emergency = POWER_ACTIONS.filter((a) => a.emergency);

  return (
    <span className={styles.wrap} ref={wrap}>
      <Button {...triggerProps}>
        <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M10 3v7M6.1 5.6a6 6 0 1 0 7.8 0" /></svg>
        {t("Питание")}
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 4.5l3 3 3-3" /></svg>
      </Button>
      {open && (
        <div id={menuId} role="menu" className={styles.menu}>
          {regular.map((a) => {
            const disabled = a.key === "on" && c.isOn;
            return (
              <button key={a.key} type="button" role="menuitem" disabled={disabled} className={styles.item}
                onClick={() => choose(() => c.open(a.key))}>
                <span>{a.title}</span>
                <span className={styles.hint}>{disabled ? t("сервер уже включён") : a.hint}</span>
              </button>
            );
          })}
          <button type="button" role="menuitem" className={styles.item} onClick={() => choose(() => void c.identify(60))}>
            <span>{t("Помигать маяком")}</span><span className={styles.hint}>{t("60 секунд, чтобы найти сервер в стойке")}</span>
          </button>
          <div className={styles.sep} role="presentation">{t("АВАРИЙНО")}</div>
          {emergency.map((a) => (
            <button key={a.key} type="button" role="menuitem" className={`${styles.item} ${a.danger ? styles.danger : ""}`}
              onClick={() => choose(() => c.open(a.key))}>
              <span>{a.title}</span><span className={styles.hint}>{a.hint}</span>
            </button>
          ))}
        </div>
      )}
      <PowerDialog c={c} />
    </span>
  );
}
