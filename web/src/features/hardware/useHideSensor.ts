import type { Sensor } from "@/shared/api/types";
import { useToast } from "@/shared/ui";
import { apiPut } from "@/platform/api/client";
import { t } from "./i18n";

/** Вентилятор стоит на нуле, а недавно крутился: возможно, его сняли — тогда датчик можно скрыть здесь же. */
export const stoppedFan = (s: Sensor) => s.kind === "fan" && s.value === 0 && !s.hidden;

/** Скрыть датчик в панели (BMC не меняется) и сказать, где вернуть. */
export function useHideSensor(onChanged?: () => void) {
  const toast = useToast();
  return async (name: string) => {
    try {
      await apiPut("/api/sensors/hidden", { name, hidden: true });
      toast.show(t("«{name}» скрыт. Вернуть можно в «BMC → Датчики и пороги»", { name }));
      onChanged?.();
    } catch (e) {
      toast.show(e instanceof Error ? e.message : String(e), true);
    }
  };
}
