import type { ReactNode } from "react";
import styles from "./PageHeader.module.css";

export function PageHeader({ path, title, actions }: { path: string; title: string; actions?: ReactNode }) {
  return (
    <div className={styles.header}>
      <div className={styles.titles}>
        <span className={styles.path}>{path}</span>
        <h1 className={styles.title}>{title}</h1>
      </div>
      {actions && <div className={styles.actions}>{actions}</div>}
    </div>
  );
}
