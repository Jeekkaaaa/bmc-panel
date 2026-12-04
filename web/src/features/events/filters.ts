import type { BmcEvent, EventSeverity } from "@/shared/api/types";

export type SeverityFilter = EventSeverity | "all";

export interface EventFilter { severity: SeverityFilter; query: string; hideKnown: boolean }

export function countBySeverity(items: BmcEvent[]): Record<SeverityFilter, number> {
  const out: Record<SeverityFilter, number> = { all: items.length, crit: 0, warn: 0, info: 0, ok: 0 };
  for (const e of items) out[e.severity] += 1;
  return out;
}

export function applyFilter(items: BmcEvent[], f: EventFilter): BmcEvent[] {
  const q = f.query.trim().toLowerCase();
  return items
    .filter((e) => (f.severity === "all" || e.severity === f.severity) && !(f.hideKnown && e.known))
    .filter((e) => !q || [e.message, e.sensor, e.original, e.note].some((x) => x.toLowerCase().includes(q)))
    .sort((a, b) => b.id - a.id);
}
