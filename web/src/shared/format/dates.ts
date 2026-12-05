import { getLang } from "@/shared/i18n";

const pad = (n: number) => String(n).padStart(2, "0");
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** «04.12» по-русски, «Dec 4» по-английски. */
const dayMonth = (d: Date) => (getLang() === "en" ? `${MONTHS[d.getMonth()]} ${d.getDate()}` : `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`);

/** «04.12 09:59:42» (+ год, если не текущий). null → «до синхр. часов». */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const date = dayMonth(d);
  const year = d.getFullYear() === new Date().getFullYear() ? "" : getLang() === "en" ? `, ${d.getFullYear()}` : `.${d.getFullYear()}`;
  return `${date}${year} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function formatTime(unixSeconds: number, withDate = false): string {
  const d = new Date(unixSeconds * 1000);
  const t = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return withDate ? `${dayMonth(d)} ${t}` : t;
}

/** Время BMC без пересчёта пояса: берём как пришло, переставляя в читаемый вид. */
export function formatClock(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2}:\d{2})/.exec(iso);
  if (!m) return iso;
  return getLang() === "en" ? `${m[1]}-${m[2]}-${m[3]} ${m[4]}` : `${m[3]}.${m[2]}.${m[1]} ${m[4]}`;
}
