import type { EventSeverity, Status } from "@/shared/api/types";
import { t } from "./i18n";

export const STATUS_TEXT: Record<Status, string> = {
  ok: t("Исправен"),
  warn: t("Внимание"),
  crit: t("Неисправность"),
  off: t("Нет данных"),
};

export const SEVERITY_TEXT: Record<EventSeverity, string> = {
  crit: t("Критично"),
  warn: t("Предупреждение"),
  info: t("Сведение"),
  ok: t("Норма"),
};

export function severityStatus(s: EventSeverity): Status {
  if (s === "info") return "off";
  return s;
}
