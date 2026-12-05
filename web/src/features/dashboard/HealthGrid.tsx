import { Link } from "react-router-dom";
import type { HealthItem } from "@/shared/api/types";
import { HEALTH_ROUTE } from "@/shared/config/routes";
import { Panel, StatusIcon } from "@/shared/ui";
import styles from "./HealthGrid.module.css";
import { t } from "./i18n";

export function HealthGrid({ items }: { items: HealthItem[] | undefined }) {
  return (
    <Panel title={t("Состояние подсистем")}>
      <div className={styles.grid}>
        {(items ?? []).map((h) => {
          const body = (
            <>
              <StatusIcon status={h.status} size={18} />
              <span className={styles.text}>
                <span className={styles.name}>{h.title}</span>
                <span className={styles.sub}>{h.text}</span>
              </span>
            </>
          );
          const to = HEALTH_ROUTE[h.key];
          return to ? (
            <Link key={h.key} to={to} className={styles.cell}>{body}</Link>
          ) : (
            <div key={h.key} className={styles.cell}>{body}</div>
          );
        })}
        {!items && <div className={styles.cell}><span className={styles.sub}>{t("Загрузка…")}</span></div>}
      </div>
    </Panel>
  );
}
