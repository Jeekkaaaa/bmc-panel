import { useEffect, useState, type ReactNode } from "react";
import { Banner } from "@/shared/ui";
import { usePanelState } from "@/platform/state/StateProvider";
import { DiscoverButton } from "@/features/bmc-maintenance";
import { Header } from "./Header";
import { Nav } from "./Nav";
import styles from "./Shell.module.css";
import { t } from "./i18n";

const NAV_KEY = "bmc-panel.nav.hidden";

export function Shell({ children }: { children: ReactNode }) {
  const { state, error } = usePanelState();
  // Боковое меню скрывается кнопкой в шапке; выбор запоминается в браузере.
  const [navOpen, setNavOpen] = useState(() => { try { return localStorage.getItem(NAV_KEY) !== "1"; } catch { return true; } });
  useEffect(() => { try { localStorage.setItem(NAV_KEY, navOpen ? "0" : "1"); } catch { /* не запоминаем */ } }, [navOpen]);
  const bmcDown = state && !state.bmc.reachable;
  return (
    <div className={styles.shell}>
      <Header navOpen={navOpen} onToggleNav={() => setNavOpen((v) => !v)} />
      {bmcDown && (
        <div className={styles.alert}>
          <Banner tone="crit">{state.bmc.error ? t("Нет связи с BMC: {error}", { error: state.bmc.error }) : t("Нет связи с BMC")}. {t("Данные на экране могут быть устаревшими.")}{" "}{!state.bmc.fake && <DiscoverButton />}</Banner>
        </div>
      )}
      {error && !state && (
        <div className={styles.alert}><Banner tone="crit">{t("Нет связи с панелью: {error}", { error })}</Banner></div>
      )}
      <div className={styles.body}>
        {navOpen && <Nav />}
        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
