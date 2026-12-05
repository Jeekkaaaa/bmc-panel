import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import styles from "./Dialog.module.css";
import { t } from "./i18n";

interface Props {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
  /** В окне есть введённое: Esc и щелчок мимо сначала переспрашивают. */
  dirty?: boolean;
}

/** Модальное окно: aria-modal, закрытие по Esc, фокус внутрь и возврат обратно. */
export function Dialog({ title, onClose, children, footer, width = 480, dirty = false }: Props) {
  const titleId = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [asking, setAsking] = useState(false);
  // Esc и щелчок мимо: с введёнными данными — сначала вопрос, без них — сразу закрыть.
  const softClose = () => (dirty ? setAsking(true) : onClose());
  const closeRef = useRef(softClose);
  closeRef.current = softClose;

  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    const node = ref.current;
    const first = node?.querySelector<HTMLElement>("input, select, textarea, button:not([data-dialog-skip])");
    (first ?? node)?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); closeRef.current(); return; }
      if (e.key !== "Tab" || !node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>("a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)"));
      if (items.length === 0) return;
      const firstEl = items[0] as HTMLElement;
      const lastEl = items[items.length - 1] as HTMLElement;
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => { document.removeEventListener("keydown", onKey); prev?.focus(); };
  }, []);

  return (
    <div className={styles.overlay} onMouseDown={(e) => e.target === e.currentTarget && softClose()}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} className={styles.dialog} style={{ maxWidth: width }}>
        <div id={titleId} className={styles.title}>{title}</div>
        {asking && (
          <div role="alert" className={styles.ask}>
            <span>{t("Введённое не сохранится.")}</span>
            <button type="button" autoFocus onClick={() => setAsking(false)}>{t("Остаться")}</button>
            <button type="button" className={styles.askLeave} onClick={onClose}>{t("Закрыть без сохранения")}</button>
          </div>
        )}
        <div className={styles.body}>{children}</div>
        {footer && <div className={styles.footer}>{footer}</div>}
      </div>
    </div>
  );
}
