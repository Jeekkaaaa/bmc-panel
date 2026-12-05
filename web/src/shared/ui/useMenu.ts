import { useCallback, useEffect, useId, useRef, useState } from "react";

const ITEMS = '[role="menuitem"]:not(:disabled)';

/**
 * Выпадающее меню с клавиатуры, как принято для role="menu": при открытии фокус
 * на первом пункте, стрелки, Home и End ходят по пунктам, Esc закрывает и
 * возвращает фокус на кнопку, Tab закрывает. Выбранный пункт тоже возвращает
 * фокус на кнопку — окно, которое он открывает, после закрытия вернёт его туда же.
 */
export function useMenu() {
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const close = useCallback((refocus: boolean) => {
    setOpen(false);
    if (refocus) trigger.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const items = () => Array.from(wrap.current?.querySelectorAll<HTMLElement>(ITEMS) ?? []);
    items()[0]?.focus();
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close(true); return; }
      if (e.key === "Tab") { setOpen(false); return; }
      const list = items();
      if (list.length === 0) return;
      const at = list.indexOf(document.activeElement as HTMLElement);
      let next = -1;
      if (e.key === "ArrowDown") next = (at + 1) % list.length;
      else if (e.key === "ArrowUp") next = (at - 1 + list.length) % list.length;
      else if (e.key === "Home") next = 0;
      else if (e.key === "End") next = list.length - 1;
      if (next < 0) return;
      e.preventDefault();
      list[next]?.focus();
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("mousedown", onDown); document.removeEventListener("keydown", onKey); };
  }, [open, close]);

  /** Пункт выбран: закрыть меню, фокус на кнопку, потом действие. */
  const choose = useCallback((run: () => void) => { close(true); run(); }, [close]);

  const triggerProps = {
    ref: trigger,
    "aria-haspopup": "menu" as const,
    "aria-expanded": open,
    "aria-controls": open ? menuId : undefined,
    onClick: () => setOpen((o) => !o),
    onKeyDown: (e: React.KeyboardEvent) => { if (e.key === "ArrowDown" && !open) { e.preventDefault(); setOpen(true); } },
  };
  return { open, wrap, menuId, choose, triggerProps };
}
