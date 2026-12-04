import { useNavigate } from "react-router-dom";
import type { UpdateInfo } from "@/shared/api/types";
import { ROUTES } from "@/shared/config/routes";
import { Button } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";

/** Пометка в шапке: есть новый выпуск панели. Проверяет сама панель, здесь только показ. */
export function UpdateBadge() {
  const navigate = useNavigate();
  const { data } = useApiData<UpdateInfo>("/api/update", { interval: 15 * 60_000 });
  if (!data?.available || !data.latest) return null;
  return (
    <Button variant="head" title="Посмотреть, что нового, и обновить" onClick={() => navigate(ROUTES.update)}>
      Обновление {data.latest.version}
    </Button>
  );
}
