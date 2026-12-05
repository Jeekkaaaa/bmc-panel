import { Link } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { Panel } from "@/shared/ui";
import styles from "./ConsoleBlock.module.css";
import { t } from "./i18n";

export function ConsoleBlock() {
  return (
    <Panel title={t("Консоль")} className={styles.panel}>
      <div className={styles.body}>
        <p className={styles.text}>
          {t("Текстовая консоль (SOL) показывает вывод сервера по последовательному порту: загрузчик, BIOS, вход в систему.")}
        </p>
        <Link to={ROUTES.console} className={styles.open}>{t("Открыть консоль")}</Link>
      </div>
    </Panel>
  );
}
