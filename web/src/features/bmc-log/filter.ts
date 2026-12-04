import type { BmcLogin } from "@/shared/api/types";

export type LogFilter = "all" | "failed";

/** Записи по фильтру: все или только неудачные входы. */
export function filterLog(items: BmcLogin[], f: LogFilter): BmcLogin[] {
  return f === "failed" ? items.filter((e) => e.severity === "warn") : items;
}

/** Адреса, с которых входили, по числу записей — для строки сводки. */
export function topIPs(items: BmcLogin[], n = 3): { ip: string; count: number }[] {
  const m = new Map<string, number>();
  for (const e of items) if (e.ip) m.set(e.ip, (m.get(e.ip) ?? 0) + 1);
  return [...m].map(([ip, count]) => ({ ip, count })).sort((a, b) => b.count - a.count || a.ip.localeCompare(b.ip)).slice(0, n);
}
