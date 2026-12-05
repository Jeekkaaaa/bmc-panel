import { useEffect, useState } from "react";
import { NavLink, useLocation } from "react-router-dom";
import type { Status } from "@/shared/api/types";
import { usePanelState } from "@/platform/state/StateProvider";
import { useUpdateAvailable } from "@/features/update";
import { NavIcon } from "./NavIcon";
import { groupOf, NAV, type NavItem } from "./navItems";
import styles from "./Nav.module.css";

const WORSE: Record<string, number> = { crit: 2, warn: 1 };

const OPEN_KEY = "bmc-panel.nav.open";

/** Какие группы раскрыты: запоминается в браузере между заходами. */
function loadOpen(current: string | null): Set<string> {
  let keys: string[];
  try { keys = JSON.parse(localStorage.getItem(OPEN_KEY) ?? "[]") as string[]; } catch { keys = []; }
  const s = new Set(Array.isArray(keys) ? keys.filter((k) => NAV.some((g) => g.key === k)) : []);
  if (current) s.add(current);
  return s;
}

function saveOpen(open: Set<string>) {
  try { localStorage.setItem(OPEN_KEY, JSON.stringify([...open])); } catch { /* без хранилища просто не запоминаем */ }
}

/** Меню по группам. Группа раскрывается при переходе в её раздел и сворачивается только нажатием.
 *  У свёрнутой группы видно, что внутри что-то не в норме. */
export function Nav() {
  const { pathname } = useLocation();
  const { state } = usePanelState();
  const update = useUpdateAvailable();
  const current = groupOf(pathname)?.key ?? null;
  const [open, setOpen] = useState<Set<string>>(() => loadOpen(current));
  // Переход в раздел раскрывает его группу; остальные остаются как были: свернуть можно только нажатием.
  useEffect(() => {
    if (current) setOpen((o) => (o.has(current) ? o : new Set(o).add(current)));
  }, [current]);
  useEffect(() => { saveOpen(open); }, [open]);
  const toggle = (key: string) => setOpen((o) => {
    const n = new Set(o);
    if (n.has(key)) n.delete(key); else n.add(key);
    return n;
  });

  const health = new Map((state?.health ?? []).map((h) => [h.key, h.status]));
  const mark = (i: NavItem): Status | "new" | null => {
    if (i.update && update) return "new";
    let worst: Status | null = null;
    for (const k of i.health ?? []) {
      const s = health.get(k);
      if (s && (WORSE[s] ?? 0) > (worst ? WORSE[worst] ?? 0 : 0)) worst = s;
    }
    return worst;
  };

  return (
    <nav aria-label="Разделы" className={styles.nav}>
      {NAV.map((g) => {
        const expanded = open.has(g.key);
        const marks = g.items.map(mark);
        const groupMark = marks.includes("crit") ? "crit" : marks.includes("warn") ? "warn" : marks.includes("new") ? "new" : null;
        return (
          <div key={g.key} className={styles.groupBox}>
            <button
              type="button"
              className={g.key === current ? styles.groupCurrent : styles.group}
              aria-expanded={expanded}
              aria-controls={`nav-${g.key}`}
              onClick={() => toggle(g.key)}
            >
              <NavIcon name={g.icon} />
              <span className={styles.groupTitle}>{g.title}</span>
              {!expanded && groupMark && <Mark kind={groupMark} />}
              <span className={styles.count}>{g.items.length}</span>
              <svg className={expanded ? styles.chevOpen : styles.chev} width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="M4.5 3l3 3-3 3" /></svg>
            </button>
            {expanded && (
              <div id={`nav-${g.key}`}>
                {g.items.map((i, n) => (
                  <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => (isActive ? styles.active : styles.link)}>
                    <span className={styles.label}>{i.label}</span>
                    {marks[n] && <Mark kind={marks[n]} />}
                  </NavLink>
                ))}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}

function Mark({ kind }: { kind: Status | "new" }) {
  if (kind === "new") return <span className={styles.new}>новое</span>;
  if (kind !== "warn" && kind !== "crit") return null;
  return <span className={kind === "crit" ? styles.dotCrit : styles.dotWarn} role="img" aria-label={kind === "crit" ? "авария" : "требует внимания"} />;
}
