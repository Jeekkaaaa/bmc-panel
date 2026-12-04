import type { ReactNode, TableHTMLAttributes } from "react";
import styles from "./Table.module.css";

interface Props extends TableHTMLAttributes<HTMLTableElement> {
  /** таблица «ключ — значение» без заголовка */
  kv?: boolean;
  clickable?: boolean;
  children: ReactNode;
}

export function Table({ kv, clickable, className, children, ...rest }: Props) {
  const cls = [styles.table, kv ? styles.kv : "", clickable ? styles.clickable : "", className ?? ""].join(" ");
  return (
    <div className={styles.scroll}>
      <table className={cls} {...rest}>{children}</table>
    </div>
  );
}

export const tableStyles = styles;
