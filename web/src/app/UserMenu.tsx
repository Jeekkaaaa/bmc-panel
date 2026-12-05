import { useEffect, useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { Button, LangSwitch } from "@/shared/ui";
import { useSession } from "@/platform/session/SessionProvider";
import { useUpdateAvailable } from "@/features/update";
import styles from "./UserMenu.module.css";
import { t } from "./i18n";

/** Имя в шапке: учётка, настройки самой панели, обновление и выход. */
export function UserMenu() {
  const { user, logout } = useSession();
  const update = useUpdateAvailable();
  const navigate = useNavigate();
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

  const go = (to: string) => { setOpen(false); navigate(to); };
  return (
    <span className={styles.wrap} ref={wrap}>
      <Button variant="head" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? menuId : undefined} onClick={() => setOpen(!open)}>
        {user} ▾
      </Button>
      {open && (
        <div id={menuId} role="menu" className={styles.menu}>
          <button type="button" role="menuitem" className={styles.item} onClick={() => go(ROUTES.account)}>
            {t("Учётка")}<span className={styles.hint}>{t("пароль, одноразовые коды, сеансы")}</span>
          </button>
          <button type="button" role="menuitem" className={styles.item} onClick={() => go(ROUTES.settingsServer)}>
            {t("Настройки панели")}<span className={styles.hint}>{t("название сервера, правила сборки RD450x")}</span>
          </button>
          <button type="button" role="menuitem" className={styles.item} onClick={() => go(ROUTES.update)}>
            {t("Обновление")}{update && <span className={styles.new}>{t(" · есть новое")}</span>}<span className={styles.hint}>{t("версия панели и выпуски")}</span>
          </button>
          <div className={styles.sep} role="presentation" />
          <div className={styles.lang}><span className={styles.hint}>{t("Язык")}</span><LangSwitch /></div>
          <div className={styles.sep} role="presentation" />
          <button type="button" role="menuitem" className={styles.item} onClick={() => { setOpen(false); void logout(); }}>{t("Выйти")}</button>
        </div>
      )}
    </span>
  );
}
