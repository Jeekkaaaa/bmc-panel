import { NavLink } from "react-router-dom";
import styles from "./Tabs.module.css";

export interface TabItem { to: string; label: string }

/** Вкладки-маршруты: каждая — отдельный адрес. */
export function Tabs({ items, label }: { items: TabItem[]; label: string }) {
  return (
    <nav aria-label={label} className={styles.tabs}>
      {items.map((t) => (
        <NavLink key={t.to} to={t.to} className={({ isActive }) => (isActive ? styles.active : styles.tab)}>
          {t.label}
        </NavLink>
      ))}
    </nav>
  );
}
