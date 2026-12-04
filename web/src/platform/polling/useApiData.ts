import { useCallback, useEffect, useRef, useState } from "react";
import { apiGet } from "@/platform/api/client";

interface Options {
  /** период опроса, мс; без него — один запрос и перечитывание по reload() */
  interval?: number;
}

export interface ApiData<T> {
  data: T | undefined;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

/** GET с необязательным опросом. Пока вкладка скрыта, опрос стоит. path = null — не запрашивать. */
export function useApiData<T>(path: string | null, { interval }: Options = {}): ApiData<T> {
  const [data, setData] = useState<T | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(path !== null);
  const [tick, setTick] = useState(0);
  const alive = useRef(0);

  const reload = useCallback(() => setTick((n) => n + 1), []);

  useEffect(() => {
    if (path === null) return;
    const ctrl = new AbortController();
    const id = ++alive.current;
    let timer: number | undefined;

    const load = async () => {
      try {
        const res = await apiGet<T>(path, ctrl.signal);
        if (alive.current !== id) return;
        setData(res);
        setError(null);
      } catch (e) {
        if (ctrl.signal.aborted || alive.current !== id) return;
        setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (alive.current === id) setLoading(false);
      }
      if (interval && alive.current === id) timer = window.setTimeout(next, interval);
    };
    const next = () => {
      if (document.hidden) { timer = window.setTimeout(next, interval); return; }
      void load();
    };

    setLoading(true);
    void load();
    return () => {
      ctrl.abort();
      alive.current += 1;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [path, interval, tick]);

  return { data, error, loading, reload };
}
