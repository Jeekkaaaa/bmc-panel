import { STATUS_TEXT } from "@/shared/format/status";
import { StatusIcon } from "@/shared/ui";
import { useSession } from "@/platform/session/SessionProvider";
import { usePanelState } from "@/platform/state/StateProvider";
import { UpdateBadge } from "@/features/update";
import { Nav } from "./Nav";
import { UserMenu } from "./UserMenu";
import styles from "./Sidebar.module.css";
import { t } from "./i18n";

/** Левая колонка: какой сервер и в каком он состоянии, меню разделов, учётка внизу. */
export function Sidebar({ onHide }: { onHide: () => void }) {
  const { state } = usePanelState();
  const { serverName } = useSession();
  const overall = state?.overall ?? "off";
  const power = state ? (state.chassis.powerOn ? t("питание вкл") : t("питание выкл")) : null;
  return (
    <aside className={styles.side}>
      <div className={styles.server}>
        <div className={styles.nameRow}>
          <span className={styles.name}>{serverName}</span>
          <button type="button" className={styles.hide} aria-label={t("Скрыть меню")} aria-expanded={true} aria-controls="side-nav" onClick={onHide}>
            <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5l-5 5 5 5" /></svg>
          </button>
        </div>
        <div className={styles.state}>
          <StatusIcon status={overall} size={14} />
          <span>{state ? STATUS_TEXT[overall] : t("Загрузка…")}</span>
          {power && <><i className={styles.dot} aria-hidden="true" /><span>{power}</span></>}
        </div>
        {state && !state.bmc.fake && <div className={`${styles.host} mono`}>BMC {state.bmc.host}</div>}
        {state?.bmc.fake && <div className={styles.fake}>{t("заглушка BMC")}</div>}
      </div>
      <Nav />
      <div className={styles.foot}>
        <UpdateBadge />
        <UserMenu />
      </div>
    </aside>
  );
}
