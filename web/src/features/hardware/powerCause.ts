import { t } from "./i18n";
/** Причины последнего события питания, как их отдаёт ipmitool («Last Power Event»). */
const CAUSES: Record<string, string> = {
  command: t("команда IPMI"),
  "ac-failed": t("пропадание сети"),
  overload: t("перегрузка"),
  interlock: t("блокировка корпуса"),
  fault: t("сбой питания"),
};

/** «command» → «команда IPMI»; несколько причин через запятую; незнакомое слово остаётся как есть. */
export function powerCause(raw: string): string {
  const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return "—";
  return parts.map((p) => CAUSES[p] ?? p).join(", ");
}
