import type { Status } from "@/shared/api/types";

const PATHS: Record<Status, string> = {
  ok: "M4.5 8.2l2.2 2.2 4.6-4.8",
  warn: "M8 4.6v4.2M8 11v.1",
  crit: "M5.2 5.2l5.6 5.6M10.8 5.2l-5.6 5.6",
  off: "M5 8h6",
};
const FILL: Record<Status, string> = {
  ok: "var(--ok)",
  warn: "var(--warn)",
  crit: "var(--crit)",
  off: "var(--off)",
};

/** Значок состояния. Смысл несёт форма знака, а не только цвет. */
export function StatusIcon({ status, size = 16 }: { status: Status; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{ flex: "none" }}>
      <circle cx="8" cy="8" r="7" fill={FILL[status]} />
      <path d={PATHS[status]} stroke="#fff" strokeWidth="1.8" fill="none" />
    </svg>
  );
}
