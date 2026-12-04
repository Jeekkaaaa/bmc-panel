const nf = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 1 });
const nf0 = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });

/** Число по-русски: запятая, пробел-разделитель тысяч. null → «—». */
export function formatNumber(value: number | null | undefined, digits?: number): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  if (digits === undefined) return nf.format(value);
  return new Intl.NumberFormat("ru-RU", { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(value);
}

export function formatInt(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return nf0.format(value);
}

/** «45 °C», «2 050 RPM»: значение с единицей, неразрывный пробел. */
export function formatWithUnit(value: number | null | undefined, unit: string): string {
  if (value === null || value === undefined) return "—";
  const sep = unit === "%" ? "" : "\u00a0";
  return `${formatNumber(value)}${unit ? sep + unit : ""}`;
}

/** Наработка в часах → «2363 дня 4 ч» */
export function formatUptimeHours(hours: number): string {
  if (!Number.isFinite(hours) || hours < 0) return "—";
  const days = Math.floor(hours / 24);
  const rest = Math.round(hours % 24);
  const word = plural(days, "день", "дня", "дней");
  return days > 0 ? `${formatInt(days)}\u00a0${word} ${rest}\u00a0ч` : `${rest}\u00a0ч`;
}

export function plural(n: number, one: string, few: string, many: string): string {
  const m10 = Math.abs(n) % 10;
  const m100 = Math.abs(n) % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

export function hex4(n: number): string {
  return n.toString(16).toUpperCase().padStart(4, "0");
}

/** Секунды → «30 мин», «1 ч 30 мин», «0» → «без ограничения» */
export function formatMinutes(seconds: number): string {
  if (!seconds) return "без ограничения";
  const min = Math.round(seconds / 60);
  if (min < 60) return `${min}\u00a0мин`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h}\u00a0ч ${m}\u00a0мин` : `${h}\u00a0ч`;
}

/** Размер файла: 1,2 ГБ, 640 МБ, 12 КБ. */
export function formatSize(bytes: number): string {
  const units = ["Б", "КБ", "МБ", "ГБ", "ТБ"];
  let v = bytes;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  const digits = i === 0 || v >= 100 ? 0 : 1;
  return `${v.toLocaleString("ru-RU", { maximumFractionDigits: digits })} ${units[i]}`;
}
