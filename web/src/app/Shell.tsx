import type { ReactNode } from "react";
import { Banner } from "@/shared/ui";
import { usePanelState } from "@/platform/state/StateProvider";
import { DiscoverButton } from "@/features/bmc-maintenance";
import { Header } from "./Header";
import { Nav } from "./Nav";
import styles from "./Shell.module.css";

export function Shell({ children }: { children: ReactNode }) {
  const { state, error } = usePanelState();
  const bmcDown = state && !state.bmc.reachable;
  return (
    <div className={styles.shell}>
      <Header />
      {bmcDown && (
        <div className={styles.alert}>
          <Banner tone="crit">Нет связи с BMC{state.bmc.error ? `: ${state.bmc.error}` : ""}. Данные на экране могут быть устаревшими.{" "}{!state.bmc.fake && <DiscoverButton />}</Banner>
        </div>
      )}
      {error && !state && (
        <div className={styles.alert}><Banner tone="crit">Нет связи с панелью: {error}</Banner></div>
      )}
      <div className={styles.body}>
        <Nav />
        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
