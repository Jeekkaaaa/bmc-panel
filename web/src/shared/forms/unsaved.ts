import { useEffect, useId } from "react";

/**
 * Несохранённые правки на странице. Формы отмечаются здесь, а меню и ссылки
 * спрашивают перед уходом (`useLeaveGuard`); закрытие вкладки — вопрос браузера.
 * Роутер без загрузчиков данных (BrowserRouter), поэтому без useBlocker.
 */
const dirtyForms = new Set<string>();

export function hasUnsaved(): boolean {
  return dirtyForms.size > 0;
}

/** Отметить форму, пока в ней есть несохранённое. */
export function useUnsavedMark(dirty: boolean) {
  const id = useId();
  useEffect(() => {
    if (!dirty) return;
    dirtyForms.add(id);
    const onUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", onUnload);
    return () => { dirtyForms.delete(id); window.removeEventListener("beforeunload", onUnload); };
  }, [dirty, id]);
}
