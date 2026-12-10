import type { HealthItem, Status } from "@/shared/api/types";
import { t } from "./i18n";

/** Заголовок раздела с состоянием: «Хранилище в норме», «Хранилище: авария». */
export function sectionTitle(name: string, status: Status | null): string {
  if (status === "ok") return t("{name} в норме", { name });
  if (status === "warn") return t("{name}: требует внимания", { name });
  if (status === "crit") return t("{name}: авария", { name });
  return name;
}

/** Пояснение под заголовком: строки подсистем из /api/state, как в полосе на обзоре. */
export function healthLead(health: HealthItem[] | undefined, keys: string[]): string | undefined {
  const items = (health ?? []).filter((h) => keys.includes(h.key));
  if (items.length === 0) return undefined;
  return items.map((h) => `${h.title}: ${h.text}`).join(". ") + ".";
}
