import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { useLeaveGuard } from "@/shared/forms/LeaveGuard";
import { STATUS_TEXT } from "@/shared/format/status";
import { Button, StatusIcon } from "@/shared/ui";
import { useSession } from "@/platform/session/SessionProvider";
import { usePanelState } from "@/platform/state/StateProvider";
import { PowerMenu } from "@/features/power";
import { UpdateBadge } from "@/features/update";
import { UserMenu } from "./UserMenu";
import styles from "./Header.module.css";
import { t } from "./i18n";

export function Header({ navOpen, onToggleNav }: { navOpen: boolean; onToggleNav: () => void }) {
  const { state } = usePanelState();
  const { serverName } = useSession();
  const navigate = useNavigate();
  const guard = useLeaveGuard();
  const overall = state?.overall ?? "off";
  const powerText = state ? (state.chassis.powerOn ? t("вкл") : t("выкл")) : "…";

  return (
    <header className={styles.header}>
      <button type="button" className={styles.navToggle} aria-label={navOpen ? t("Скрыть меню") : t("Показать меню")} aria-expanded={navOpen} aria-controls="side-nav" onClick={onToggleNav}>
        <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" /></svg>
      </button>
      <span className={styles.name}>{serverName}</span>
      <span className={styles.status}><StatusIcon status={overall} />{state ? STATUS_TEXT[overall] : t("Загрузка…")}</span>
      <span className={styles.dim}>{t("Питание: {state}", { state: powerText })}</span>
      {state && !state.bmc.fake && <span className={`${styles.dim} mono`}>BMC {state.bmc.host}</span>}
      {state?.bmc.fake && <span className={styles.fake}>{t("заглушка BMC")}</span>}
      <span className={styles.spacer} />
      <UpdateBadge />
      <Button variant="head" onClick={() => guard(() => navigate(ROUTES.console))}>{t("Виртуальная консоль")}</Button>
      <PowerMenu />
      <UserMenu />
    </header>
  );
}
