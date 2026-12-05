import { useCallback, useState } from "react";
import type { PowerAction } from "@/shared/api/types";
import { useToast } from "@/shared/ui";
import { apiPost } from "@/platform/api/client";
import { usePanelState } from "@/platform/state/StateProvider";
import { POWER_DONE } from "./actions";
import { useSession } from "@/platform/session/SessionProvider";
import { t } from "./i18n";

/** Выбранное действие, отправка POST /api/power и /api/identify, результат в тосте. */
export function usePowerController() {
  const { serverName } = useSession();
  const { state, reload } = usePanelState();
  const toast = useToast();
  const [ask, setAsk] = useState<PowerAction | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = useCallback((a: PowerAction) => { setError(null); setAsk(a); }, []);
  const close = useCallback(() => { setAsk(null); setError(null); }, []);

  const confirm = useCallback(async () => {
    if (!ask) return;
    setBusy(true);
    setError(null);
    try {
      await apiPost("/api/power", { action: ask, confirm: ask === "off" ? serverName : "yes" });
      toast.show(POWER_DONE[ask]);
      setAsk(null);
      reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }, [ask, reload, toast, serverName]);

  const identify = useCallback(async (seconds = 60) => {
    try {
      await apiPost("/api/identify", { seconds });
      toast.show(seconds > 0 ? t("Маяк горит {n} с", { n: seconds }) : t("Маяк погашен"));
    } catch (e) {
      toast.show(e instanceof Error ? e.message : String(e), true);
    }
  }, [toast]);

  return { isOn: state?.chassis.powerOn ?? state?.power === "on", ask, open, close, confirm, busy, error, identify };
}
