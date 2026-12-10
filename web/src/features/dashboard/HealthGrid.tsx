import { Link } from "react-router-dom";
import type { HealthItem } from "@/shared/api/types";
import { HEALTH_ROUTE } from "@/shared/config/routes";
import { StatusIcon } from "@/shared/ui";
import styles from "./HealthGrid.module.css";
import { t } from "./i18n";

/** Полоса «Состояние подсистем»: каждая подсистема — значок, название и одна строка; ведёт в свой раздел. */
export function HealthGrid({ items }: { items: HealthItem[] | undefined }) {
  return (
    <section className={styles.strip} aria-label={t("Состояние подсистем")}>
      {(items ?? []).map((h) => {
        const cls = [styles.cell, styles[h.status] ?? ""].join(" ");
        const body = (
          <>
            <StatusIcon status={h.status} size={15} />
            <span className={styles.text}>
              <span className={styles.name}>{h.title}</span>
              <span className={styles.sub}>{h.text}</span>
            </span>
          </>
        );
        const to = HEALTH_ROUTE[h.key];
        return to ? <Link key={h.key} to={to} className={cls}>{body}</Link> : <div key={h.key} className={cls}>{body}</div>;
      })}
      {!items && <div className={styles.cell}><span className={styles.sub}>{t("Загрузка…")}</span></div>}
    </section>
  );
}
