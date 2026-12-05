import { Link, useNavigate } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { STATUS_TEXT } from "@/shared/format/status";
import { Button, StatusIcon } from "@/shared/ui";
import { useSession } from "@/platform/session/SessionProvider";
import { usePanelState } from "@/platform/state/StateProvider";
import { PowerMenu } from "@/features/power";
import { UpdateBadge } from "@/features/update";
import styles from "./Header.module.css";

export function Header() {
  const { state } = usePanelState();
  const { user, logout, serverName } = useSession();
  const navigate = useNavigate();
  const overall = state?.overall ?? "off";
  const powerText = state ? (state.chassis.powerOn ? "вкл" : "выкл") : "…";

  return (
    <header className={styles.header}>
      <span className={styles.name}>{serverName}</span>
      <span className={styles.status}><StatusIcon status={overall} />{state ? STATUS_TEXT[overall] : "Загрузка…"}</span>
      <span className={styles.dim}>Питание: {powerText}</span>
      {state && <span className={`${styles.dim} mono`}>BMC {state.bmc.host}</span>}
      {state?.bmc.fake && <span className={styles.fake}>заглушка BMC</span>}
      <span className={styles.spacer} />
      <UpdateBadge />
      <Button variant="head" onClick={() => navigate(ROUTES.console)}>Виртуальная консоль</Button>
      <PowerMenu />
      <Link to={ROUTES.account} className={styles.user} title="Учётка панели">{user}</Link>
      <Button variant="head" onClick={() => void logout()}>Выйти</Button>
    </header>
  );
}
