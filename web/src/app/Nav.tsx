import { NavLink } from "react-router-dom";
import { NAV } from "./navItems";
import styles from "./Nav.module.css";

export function Nav() {
  return (
    <nav aria-label="Разделы" className={styles.nav}>
      {NAV.map((g) => (
        <div key={g.title}>
          <div className={styles.group}>{g.title}</div>
          {g.items.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? styles.active : styles.link)}>
              {i.label}
            </NavLink>
          ))}
        </div>
      ))}
    </nav>
  );
}
