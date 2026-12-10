import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { LINKS } from "@/shared/config/links";
import { LangSwitch } from "@/shared/ui";
import { useMenu } from "@/shared/ui/useMenu";
import { useLeaveGuard } from "@/shared/forms/LeaveGuard";
import { useSession } from "@/platform/session/SessionProvider";
import { useUpdateAvailable } from "@/features/update";
import styles from "./UserMenu.module.css";
import { t } from "./i18n";

/** Учётка внизу меню: имя открывает учётку, настройки самой панели, обновление, язык; рядом «Выйти». */
export function UserMenu() {
  const { user, logout } = useSession();
  const update = useUpdateAvailable();
  const navigate = useNavigate();
  const { open, wrap, menuId, choose, triggerProps } = useMenu();

  const guard = useLeaveGuard();
  const go = (to: string) => choose(() => guard(() => navigate(to)));
  return (
    <div className={styles.row}>
      <span className={styles.wrap} ref={wrap}>
        <button type="button" className={styles.trigger} {...triggerProps}>
          <span className={styles.avatar} aria-hidden="true">{user.slice(0, 1).toLowerCase()}</span>
          <span className={styles.user}>{user}</span>
          {update && <span className={styles.newDot} role="img" aria-label={t("есть обновление")} />}
          <svg className={styles.chev} width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M3 7.5l3-3 3 3" /></svg>
        </button>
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
            <a role="menuitem" className={styles.item} href={LINKS.kofi} target="_blank" rel="noopener noreferrer" onClick={() => choose(() => {})}>
              {t("Поддержать проект")}<span className={styles.hint}>{t("Ko-fi, откроется в новой вкладке")}</span>
            </a>
            <div className={styles.sep} role="presentation" />
            <div className={styles.lang}><span className={styles.hint}>{t("Язык")}</span><LangSwitch /></div>
          </div>
        )}
      </span>
      <button type="button" className={styles.out} onClick={() => guard(() => void logout())}>{t("Выйти")}</button>
    </div>
  );
}
