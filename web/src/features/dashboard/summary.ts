import type { HealthItem, Sensor } from "@/shared/api/types";
import { t } from "./i18n";

/** Строка под «Исправен»: что не в норме, или что отклонений нет. Только по данным /api/state. */
export function leadText(health: HealthItem[] | undefined): string {
  if (!health) return "…";
  const crit = health.filter((h) => h.status === "crit").map((h) => h.title);
  const warn = health.filter((h) => h.status === "warn").map((h) => h.title);
  if (crit.length) return t("Авария: {list}.", { list: [...crit, ...warn].join(", ") });
  if (warn.length) return t("Требуют внимания: {list}.", { list: warn.join(", ") });
  return t("Отклонений нет: все подсистемы с датчиками в норме.");
}

/** Самый тёплый из видимых датчиков температуры. */
export function warmest(sensors: Sensor[] | undefined): Sensor | null {
  let best: Sensor | null = null;
  for (const s of sensors ?? []) {
    if (s.kind !== "temp" || s.hidden || s.value === null) continue;
    if (!best || (best.value ?? -Infinity) < s.value) best = s;
  }
  return best;
}
