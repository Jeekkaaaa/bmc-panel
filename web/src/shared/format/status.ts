import type { EventSeverity, Status } from "@/shared/api/types";

export const STATUS_TEXT: Record<Status, string> = {
  ok: "Исправен",
  warn: "Внимание",
  crit: "Неисправность",
  off: "Нет данных",
};

export const SEVERITY_TEXT: Record<EventSeverity, string> = {
  crit: "Критично",
  warn: "Предупреждение",
  info: "Сведение",
  ok: "Норма",
};

export function severityStatus(s: EventSeverity): Status {
  if (s === "info") return "off";
  return s;
}
