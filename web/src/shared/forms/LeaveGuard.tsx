import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ConfirmDialog } from "@/shared/ui/ConfirmDialog";
import { hasUnsaved } from "./unsaved";
import { t } from "./i18n";

type Guard = (go: () => void) => void;
const GuardContext = createContext<Guard>((go) => go());

/** Переход с вопросом, если на странице есть несохранённое: `guard(() => navigate(to))`. */
export function useLeaveGuard(): Guard {
  return useContext(GuardContext);
}

/** Ссылка внутри панели, по которой браузер ушёл бы сам; иначе null. */
function internalLink(e: MouseEvent): URL | null {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const a = (e.target as Element | null)?.closest?.("a[href]");
  if (!(a instanceof HTMLAnchorElement) || a.hasAttribute("download") || (a.target && a.target !== "_self")) return null;
  const url = new URL(a.href);
  return url.origin === window.location.origin ? url : null;
}

/**
 * Один вопрос «Уйти без сохранения?» на всю панель. Ловит щелчки по любым
 * ссылкам внутри панели (меню, ссылки на страницах) раньше роутера; кнопки,
 * которые переходят сами, зовут `useLeaveGuard()`. Роутер без загрузчиков
 * данных (BrowserRouter), поэтому без useBlocker.
 */
export function LeaveGuardProvider({ children }: { children: ReactNode }) {
  const [pending, setPending] = useState<(() => void) | null>(null);
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const here = useRef(pathname + search);
  useEffect(() => { here.current = pathname + search; }, [pathname, search]);

  const guard: Guard = (go) => (hasUnsaved() ? setPending(() => go) : go());

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (!hasUnsaved()) return;
      const url = internalLink(e);
      if (!url || url.pathname + url.search === here.current) return;
      // Раньше обработчика роутера: сам переход сделаем после ответа.
      e.preventDefault();
      e.stopPropagation();
      setPending(() => () => navigate(url.pathname + url.search + url.hash));
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [navigate]);

  return (
    <GuardContext.Provider value={guard}>
      {children}
      {pending && (
        <ConfirmDialog
          title={t("Уйти без сохранения?")}
          text={t("На этой странице есть несохранённые изменения. Если уйти, они пропадут.")}
          okLabel={t("Уйти")}
          onConfirm={() => { const go = pending; setPending(null); go(); }}
          onCancel={() => setPending(null)}
        />
      )}
    </GuardContext.Provider>
  );
}
