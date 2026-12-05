import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/shared/ui";
import { COMBO_GROUPS, type Key } from "./keys";
import { t } from "./i18n";
import styles from "./KeysMenu.module.css";

/** Кнопка «Клавиши ▾»: сочетания, которые браузер не пропускает на сервер. */
export function KeysMenu({ disabled, onSend }: { disabled: boolean; onSend: (keys: Key[]) => void }) {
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

  return (
    <span className={styles.wrap} ref={wrap}>
      <Button small disabled={disabled} aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => setOpen(!open)}>
        {t("Клавиши ▾")}
      </Button>
      {open && (
        <div id={menuId} role="menu" className={styles.menu}>
          {COMBO_GROUPS.map((g) => (
            <div key={g.title} role="group" aria-label={g.title}>
              <div className={styles.sep} role="presentation">{g.title}</div>
              {g.combos.map((c) => (
                <button key={c.id} type="button" role="menuitem" className={styles.item} onClick={() => { setOpen(false); onSend(c.keys); }}>
                  <span className="mono">{c.label}</span>
                  <span className={styles.hint}>{c.hint}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}
    </span>
  );
}
