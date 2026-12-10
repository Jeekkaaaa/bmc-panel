import { useEffect, useState } from "react";
import type { HistoryPeriod, HistoryResponse, HistorySeries } from "@/shared/api/types";
import { apiGet } from "@/platform/api/client";

/** Сервер отдаёт не больше 8 датчиков за запрос — больше просим частями. */
const CHUNK = 8;

export interface History { series: HistorySeries[] | undefined; error: string | null; loading: boolean }

/** История нескольких датчиков с опросом. Пока вкладка скрыта, опрос стоит. Пустой список — без запросов. */
export function useHistory(names: string[], period: HistoryPeriod, interval = 60000): History {
  const key = names.join(",");
  const [state, setState] = useState<History>({ series: undefined, error: null, loading: names.length > 0 });
  useEffect(() => {
    const list = key ? key.split(",") : [];
    if (list.length === 0) { setState({ series: [], error: null, loading: false }); return; }
    const ctrl = new AbortController();
    let timer: number | undefined;
    let alive = true;
    const load = async () => {
      if (document.hidden) { timer = window.setTimeout(() => void load(), interval); return; }
      try {
        const chunks: string[][] = [];
        for (let i = 0; i < list.length; i += CHUNK) chunks.push(list.slice(i, i + CHUNK));
        const res = await Promise.all(chunks.map((c) => apiGet<HistoryResponse>(`/api/history?names=${c.map(encodeURIComponent).join(",")}&period=${period}`, ctrl.signal)));
        if (alive) setState({ series: res.flatMap((r) => r.series), error: null, loading: false });
      } catch (e) {
        if (alive && !ctrl.signal.aborted) setState((s) => ({ ...s, error: e instanceof Error ? e.message : String(e), loading: false }));
      }
      if (alive) timer = window.setTimeout(() => void load(), interval);
    };
    setState((s) => ({ ...s, loading: true }));
    void load();
    return () => { alive = false; ctrl.abort(); if (timer !== undefined) window.clearTimeout(timer); };
  }, [key, period, interval]);
  return state;
}
