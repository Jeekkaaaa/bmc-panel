import type { HealthItem, Status } from "@/shared/api/types";

const RANK: Record<Status, number> = { crit: 3, warn: 2, ok: 1, off: 0 };

/** Худшее состояние нескольких подсистем из /api/state; нет ни одной — null. */
export function worstOf(health: HealthItem[] | undefined, keys: string[]): Status | null {
  const list = (health ?? []).filter((h) => keys.includes(h.key));
  if (list.length === 0) return null;
  return list.reduce<Status>((w, h) => (RANK[h.status] > RANK[w] ? h.status : w), "off");
}
