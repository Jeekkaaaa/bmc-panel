import type { ReactNode } from "react";
import styles from "./Panel.module.css";

interface Props {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  padded?: boolean;
  className?: string;
  as?: "section" | "div";
  labelledBy?: string;
}

export function Panel({ title, actions, children, footer, padded = false, className, as: Tag = "section" }: Props) {
  return (
    <Tag className={`${styles.panel} ${className ?? ""}`}>
      {title !== undefined && (
        <div className={styles.head}>
          <h2 className={styles.title}>{title}</h2>
          {actions && <div className={styles.actions}>{actions}</div>}
        </div>
      )}
      <div className={padded ? styles.padded : undefined}>{children}</div>
      {footer && <div className={styles.footer}>{footer}</div>}
    </Tag>
  );
}
