import { useState } from "react";
import { Button, useToast } from "@/shared/ui";
import { apiPost } from "@/platform/api/client";

/** Ищет BMC в подсетях панели и проверяет, что это тот же контроллер (по MAC и серийному номеру). */
export function DiscoverButton({ variant }: { variant?: "default" | "danger" }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const find = async () => {
    setBusy(true);
    try {
      const r = await apiPost<{ host: string }>("/api/bmc/discover");
      toast.show(`BMC на ${r.host}`);
    } catch (e) {
      toast.show(`Не нашёл: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Button variant={variant} onClick={() => void find()} disabled={busy}>
      {busy ? "Ищу BMC…" : "Найти BMC"}
    </Button>
  );
}
