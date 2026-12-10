import { useEffect, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { Banner, Button, PageToolsProvider } from "@/shared/ui";
import { LeaveGuardProvider, useLeaveGuard } from "@/shared/forms/LeaveGuard";
import { usePanelState } from "@/platform/state/StateProvider";
import { DiscoverButton } from "@/features/bmc-maintenance";
import { PowerMenu } from "@/features/power";
import { Sidebar } from "./Sidebar";
import styles from "./Shell.module.css";
import { t } from "./i18n";

const NAV_KEY = "bmc-panel.nav.hidden";

export function Shell({ children }: { children: ReactNode }) {
  const { state, error } = usePanelState();
  // Боковое меню скрывается кнопкой в его шапке; выбор запоминается в браузере.
  const [navOpen, setNavOpen] = useState(() => { try { return localStorage.getItem(NAV_KEY) !== "1"; } catch { return true; } });
  useEffect(() => { try { localStorage.setItem(NAV_KEY, navOpen ? "0" : "1"); } catch { /* не запоминаем */ } }, [navOpen]);
  const bmcDown = state && !state.bmc.reachable;
  return (
    <LeaveGuardProvider>
    <div className={styles.shell}>
      <a className={styles.skip} href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>{t("К содержимому")}</a>
      {navOpen ? (
        <Sidebar onHide={() => setNavOpen(false)} />
      ) : (
        <div className={styles.rail}>
          <button type="button" className={styles.railBtn} aria-label={t("Показать меню")} aria-expanded={false} onClick={() => setNavOpen(true)}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14" /></svg>
          </button>
        </div>
      )}
      <main id="main" tabIndex={-1} className={styles.main}>
        {bmcDown && (
          <Banner tone="crit">{state.bmc.error ? t("Нет связи с BMC: {error}", { error: state.bmc.error }) : t("Нет связи с BMC")}. {t("Данные на экране могут быть устаревшими.")}{" "}{!state.bmc.fake && <DiscoverButton />}</Banner>
        )}
        {error && !state && <Banner tone="crit">{t("Нет связи с панелью: {error}", { error })}</Banner>}
        <PageToolsProvider value={<Tools />}>{children}</PageToolsProvider>
      </main>
    </div>
    </LeaveGuardProvider>
  );
}

/** Кнопки на каждой странице, справа в шапке: консоль (кроме самой консоли) и меню питания. */
function Tools() {
  const navigate = useNavigate();
  const guard = useLeaveGuard();
  const { pathname } = useLocation();
  const onConsole = pathname === ROUTES.console || pathname.startsWith(ROUTES.console + "/");
  return (
    <>
      {!onConsole && (
        <Button variant="primary" onClick={() => guard(() => navigate(ROUTES.console))}>
          <svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2.5 3.5h15v10h-15zM7 17h6M10 13.5V17" /></svg>
          {t("Виртуальная консоль")}
        </Button>
      )}
      <PowerMenu />
    </>
  );
}
