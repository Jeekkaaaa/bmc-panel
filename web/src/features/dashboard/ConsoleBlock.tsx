import { useNavigate } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui";
import styles from "./ConsoleBlock.module.css";
import { t } from "./i18n";

/** Быстрый вход в текстовую консоль: загрузчик, BIOS, вход в систему. */
export function ConsoleBlock() {
  const navigate = useNavigate();
  return (
    <div className={styles.sol}>
      <div>
        <b className={styles.name}>{t("Текстовая консоль")}</b>
        <span className={styles.text}>{t("Загрузчик, BIOS и вход в систему по последовательному порту")}</span>
      </div>
      <Button small onClick={() => navigate(`${ROUTES.console}/sol`)}>{t("Открыть")}</Button>
    </div>
  );
}
