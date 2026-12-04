const pad = (n: number) => String(n).padStart(2, "0");

/** «04.12 09:59:42» (+ год, если не текущий). null → «до синхр. часов». */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const date = `${pad(d.getDate())}.${pad(d.getMonth() + 1)}`;
  const year = d.getFullYear() === new Date().getFullYear() ? "" : `.${d.getFullYear()}`;
  return `${date}${year} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function formatTime(unixSeconds: number, withDate = false): string {
  const d = new Date(unixSeconds * 1000);
  const t = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  return withDate ? `${pad(d.getDate())}.${pad(d.getMonth() + 1)} ${t}` : t;
}

/** Время BMC без пересчёта пояса: берём как пришло, переставляя в читаемый вид. */
export function formatClock(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}:\d{2}:\d{2})/.exec(iso);
  return m ? `${m[3]}.${m[2]}.${m[1]} ${m[4]}` : iso;
}
