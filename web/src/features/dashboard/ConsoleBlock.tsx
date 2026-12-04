import { Link } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { Panel } from "@/shared/ui";
import styles from "./ConsoleBlock.module.css";

export function ConsoleBlock() {
  return (
    <Panel title="Консоль" className={styles.panel}>
      <div className={styles.body}>
        <p className={styles.text}>
          Текстовая консоль (SOL) показывает вывод сервера по последовательному порту: загрузчик, BIOS, вход в систему.
        </p>
        <Link to={ROUTES.console} className={styles.open}>Открыть консоль</Link>
      </div>
    </Panel>
  );
}
