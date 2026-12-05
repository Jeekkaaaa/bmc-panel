import { useCallback, useState } from "react";
import { useUnsavedMark } from "./unsaved";

/**
 * Черновик формы поверх данных сервера. Когда сервер отдал новое значение
 * (после перечитывания), черновик сбрасывается к нему. Пока есть несохранённое,
 * уход со страницы через меню переспрашивает.
 */
export function useDraft<T>(server: T | undefined) {
  const serverKey = JSON.stringify(server ?? null);
  const [draft, setDraft] = useState<T | undefined>(server);
  const [seen, setSeen] = useState(serverKey);
  if (serverKey !== seen) {
    setSeen(serverKey);
    setDraft(server);
  }
  const reset = useCallback(() => setDraft(server), [server]);
  const patch = useCallback((p: Partial<T>) => setDraft((d) => (d === undefined ? d : { ...d, ...p })), []);
  const dirty = server !== undefined && JSON.stringify(draft ?? null) !== serverKey;
  useUnsavedMark(dirty);
  return { draft, setDraft, patch, reset, dirty };
}
