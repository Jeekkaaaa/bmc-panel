import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { PanelState } from "@/shared/api/types";
import { useApiData } from "@/platform/polling/useApiData";

interface StateApi {
  state: PanelState | undefined;
  error: string | null;
  reload: () => void;
}

const Ctx = createContext<StateApi | null>(null);

/** Общее состояние сервера: /api/state раз в 5 секунд, читают шапка, панель и действия с питанием. */
export function StateProvider({ children }: { children: ReactNode }) {
  const { data, error, reload } = useApiData<PanelState>("/api/state", { interval: 5000 });
  const value = useMemo(() => ({ state: data, error, reload }), [data, error, reload]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePanelState(): StateApi {
  const v = useContext(Ctx);
  if (!v) throw new Error("usePanelState вне StateProvider"); // i18n-ignore: ошибка разработчика
  return v;
}
