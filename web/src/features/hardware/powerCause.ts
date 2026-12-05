/** Причины последнего события питания, как их отдаёт ipmitool («Last Power Event»). */
const CAUSES: Record<string, string> = {
  command: "команда IPMI",
  "ac-failed": "пропадание сети",
  overload: "перегрузка",
  interlock: "блокировка корпуса",
  fault: "сбой питания",
};

/** «command» → «команда IPMI»; несколько причин через запятую; незнакомое слово остаётся как есть. */
export function powerCause(raw: string): string {
  const parts = raw.split(",").map((s) => s.trim()).filter(Boolean);
  if (parts.length === 0) return "—";
  return parts.map((p) => CAUSES[p] ?? p).join(", ");
}
