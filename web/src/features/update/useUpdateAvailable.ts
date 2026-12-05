import type { UpdateInfo } from "@/shared/api/types";
import { useApiData } from "@/platform/polling/useApiData";

/** Есть ли новый выпуск панели: для пометки в меню. Проверяет сама панель, здесь только чтение. */
export function useUpdateAvailable(): boolean {
  const { data } = useApiData<UpdateInfo>("/api/update", { interval: 15 * 60_000 });
  return !!data?.available && !!data.latest;
}
