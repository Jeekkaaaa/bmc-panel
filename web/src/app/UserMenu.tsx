import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { LINKS } from "@/shared/config/links";
import { Button, LangSwitch } from "@/shared/ui";
import { useMenu } from "@/shared/ui/useMenu";
import { useLeaveGuard } from "@/shared/forms/LeaveGuard";
import { useSession } from "@/platform/session/SessionProvider";
import { useUpdateAvailable } from "@/features/update";
import styles from "./UserMenu.module.css";
import { t } from "./i18n";

/** Имя в шапке: учётка, настройки самой панели, обновление, поддержка проекта и выход. */
export function UserMenu() {
  const { user, logout } = useSession();
  const update = useUpdateAvailable();
  const navigate = useNavigate();
  const { open, wrap, menuId, choose, triggerProps } = useMenu();

  const guard = useLeaveGuard();
  const go = (to: string) => choose(() => guard(() => navigate(to)));
  return (
    <span className={styles.wrap} ref={wrap}>
      <Button variant="head" {...triggerProps}>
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
          <a role="menuitem" className={styles.item} href={LINKS.kofi} target="_blank" rel="noopener noreferrer" onClick={() => choose(() => {})}>
            {t("Поддержать проект")}<span className={styles.hint}>{t("Ko-fi, откроется в новой вкладке")}</span>
          </a>
          <div className={styles.sep} role="presentation" />
          <div className={styles.lang}><span className={styles.hint}>{t("Язык")}</span><LangSwitch /></div>
          <div className={styles.sep} role="presentation" />
          <button type="button" role="menuitem" className={styles.item} onClick={() => choose(() => guard(() => void logout()))}>{t("Выйти")}</button>
        </div>
      )}
    </span>
  );
}
