import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/shared/ui";
import { POWER_ACTIONS } from "./actions";
import { PowerDialog } from "./PowerDialog";
import { usePowerController } from "./usePowerController";
import styles from "./PowerMenu.module.css";
import { t } from "./i18n";

/** Кнопка «Питание ▾» в шапке. */
export function PowerMenu() {
  const c = usePowerController();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open]);

  const regular = POWER_ACTIONS.filter((a) => !a.emergency);
  const emergency = POWER_ACTIONS.filter((a) => a.emergency);

  return (
    <span className={styles.wrap} ref={wrap}>
      <Button variant="head" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => setOpen(!open)}>
        {t("Питание")} ▾
      </Button>
      {open && (
        <div id={menuId} role="menu" className={styles.menu}>
          {regular.map((a) => {
            const disabled = a.key === "on" && c.isOn;
            return (
              <button key={a.key} type="button" role="menuitem" disabled={disabled} className={styles.item}
                onClick={() => { setOpen(false); c.open(a.key); }}>
                <span>{a.title}</span>
                <span className={styles.hint}>{disabled ? t("сервер уже включён") : a.hint}</span>
              </button>
            );
          })}
          <button type="button" role="menuitem" className={styles.item} onClick={() => { setOpen(false); void c.identify(60); }}>
            <span>{t("Помигать маяком")}</span><span className={styles.hint}>{t("60 секунд")}</span>
          </button>
          <div className={styles.sep} role="presentation">{t("АВАРИЙНО")}</div>
          {emergency.map((a) => (
            <button key={a.key} type="button" role="menuitem" className={`${styles.item} ${a.danger ? styles.danger : ""}`}
              onClick={() => { setOpen(false); c.open(a.key); }}>
              <span>{a.title}</span><span className={styles.hint}>{a.hint}</span>
            </button>
          ))}
        </div>
      )}
      <PowerDialog c={c} />
    </span>
  );
}
