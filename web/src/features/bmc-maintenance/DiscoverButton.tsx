import { useState } from "react";
import { Button, useToast } from "@/shared/ui";
import { apiPost } from "@/platform/api/client";
import { t } from "./i18n";

/** Ищет BMC в подсетях панели и проверяет, что это тот же контроллер (по MAC и серийному номеру). */
export function DiscoverButton({ variant }: { variant?: "default" | "danger" }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const find = async () => {
    setBusy(true);
    try {
      const r = await apiPost<{ host: string }>("/api/bmc/discover");
      toast.show(t("BMC на {host}", { host: r.host }));
    } catch (e) {
      toast.show(t("Не нашёл: {error}", { error: e instanceof Error ? e.message : String(e) }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant={variant} onClick={() => void find()} disabled={busy}>
      {busy ? t("Ищу BMC…") : t("Найти BMC")}
    </Button>
  );
}
