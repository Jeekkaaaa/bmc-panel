import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import styles from "./Toast.module.css";
import { t } from "./i18n";

interface ToastItem { id: number; text: string; error: boolean }
interface ToastApi { show: (text: string, error?: boolean) => void }

const Ctx = createContext<ToastApi>({ show: () => undefined });

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const show = useCallback((text: string, error = false) => {
    const id = Date.now() + Math.random();
    setItems((x) => [...x, { id, text, error }]);
    window.setTimeout(() => setItems((x) => x.filter((i) => i.id !== id)), error ? 10000 : 5000);
  }, []);
  const api = useMemo(() => ({ show }), [show]);
  return (
    <Ctx.Provider value={api}>
      {children}
      <div className={styles.stack} aria-live="polite">
        {items.map((i) => (
          <div key={i.id} className={`${styles.toast} ${i.error ? styles.error : ""}`} role={i.error ? "alert" : "status"}>
            {i.text}
            <button type="button" aria-label={t("Закрыть")} onClick={() => setItems((x) => x.filter((n) => n.id !== i.id))}>×</button>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

export function useToast(): ToastApi {
  return useContext(Ctx);
}
