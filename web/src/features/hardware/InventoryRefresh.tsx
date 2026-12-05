import { apiPost } from "@/platform/api/client";
import { formatDateTime } from "@/shared/format/dates";
import { RefreshButton } from "@/shared/forms/RefreshButton";
import { t } from "./i18n";

/** Когда состав прочитан у BMC и кнопка перечитать. Состав хранится в панели, BMC спрашивается раз в сутки. */
export function InventoryRefresh({ readAt, onDone }: { readAt?: string | null; onDone: () => void }) {
  return (
    <span style={{ display: "inline-flex", gap: 10, alignItems: "center" }}>
      <span className="muted" style={{ fontSize: 12 }}>{readAt ? t("прочитан {time}", { time: formatDateTime(readAt) }) : t("ещё не прочитан")}</span>
      <RefreshButton label={t("Перечитать состав")} run={async () => { await apiPost("/api/inventory/refresh"); onDone(); }} />
    </span>
  );
}
