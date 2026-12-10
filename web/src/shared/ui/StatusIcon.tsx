import type { Status } from "@/shared/api/types";

const PATHS: Record<Status, string> = {
  ok: "M5 8.3l2 2 4-4.4",
  warn: "M8 4.4v4.6M8 11.2v.1",
  crit: "M5.4 5.4l5.2 5.2M10.6 5.4l-5.2 5.2",
  off: "M5.2 8h5.6",
};

/** Значок состояния. Смысл несёт форма знака, цвет — только у отклонений:
 *  норма и «нет данных» — контур в цвет текста, внимание и авария — залитый круг. */
export function StatusIcon({ status, size = 16 }: { status: Status; size?: number }) {
  const alarm = status === "warn" || status === "crit";
  const color = status === "warn" ? "var(--warn)" : status === "crit" ? "var(--crit)" : status === "off" ? "var(--off)" : "currentColor";
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" style={{ flex: "none" }}>
      {alarm ? (
        <>
          <circle cx="8" cy="8" r="7.2" fill={color} />
          <path d={PATHS[status]} stroke="var(--on-accent)" strokeWidth="1.8" strokeLinecap="round" fill="none" />
        </>
      ) : (
        <>
          <circle cx="8" cy="8" r="6.6" fill="none" stroke={color} strokeWidth="1.3" />
          <path d={PATHS[status]} stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </>
      )}
    </svg>
  );
}
