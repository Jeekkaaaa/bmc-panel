import { Button } from "@/shared/ui";
import { useMenu } from "@/shared/ui/useMenu";
import { COMBO_GROUPS, type Key } from "./keys";
import { t } from "./i18n";
import styles from "./KeysMenu.module.css";

/** Кнопка «Клавиши ▾»: сочетания, которые браузер не пропускает на сервер. */
export function KeysMenu({ disabled, onSend }: { disabled: boolean; onSend: (keys: Key[]) => void }) {
  const { open, wrap, menuId, choose, triggerProps } = useMenu();

  return (
    <span className={styles.wrap} ref={wrap}>
      <Button small disabled={disabled} {...triggerProps}>
        {t("Клавиши ▾")}
      </Button>
      {open && (
        <div id={menuId} role="menu" className={styles.menu}>
          {COMBO_GROUPS.map((g) => (
            <div key={g.title} role="group" aria-label={g.title}>
              <div className={styles.sep} role="presentation">{g.title}</div>
              {g.combos.map((c) => (
                <button key={c.id} type="button" role="menuitem" className={styles.item} onClick={() => choose(() => onSend(c.keys))}>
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
