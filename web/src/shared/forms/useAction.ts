import { useCallback, useState } from "react";
import { t } from "./i18n";

export interface ActionResult { ok: boolean; text: string }

/** Выполнение действия с состоянием «идёт» и результатом/ошибкой для показа под формой. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const [result, setResult] = useState<ActionResult | null>(null);
  const run = useCallback(async (fn: () => Promise<unknown>, okText = t("Применено")): Promise<boolean> => {
    setPending(true);
    setResult(null);
    try {
      await fn();
      setResult({ ok: true, text: okText });
      return true;
    } catch (e) {
      setResult({ ok: false, text: e instanceof Error ? e.message : String(e) });
      return false;
    } finally {
      setPending(false);
    }
  }, []);
  const clear = useCallback(() => setResult(null), []);
  return { pending, result, run, clear };
}
