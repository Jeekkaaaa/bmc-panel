import { apiPost } from "@/platform/api/client";
import { formatDateTime } from "@/shared/format/dates";
import { RefreshButton } from "@/shared/forms/RefreshButton";

/** Когда состав прочитан у BMC и кнопка перечитать. Состав хранится в панели, BMC спрашивается раз в сутки. */
export function InventoryRefresh({ readAt, onDone }: { readAt?: string | null; onDone: () => void }) {
  return (
    <span style={{ display: "inline-flex", gap: 10, alignItems: "center" }}>
      <span className="muted" style={{ fontSize: 12 }}>{readAt ? `прочитан ${formatDateTime(readAt)}` : "ещё не прочитан"}</span>
      <RefreshButton label="Перечитать состав" run={async () => { await apiPost("/api/inventory/refresh"); onDone(); }} />
    </span>
  );
}
