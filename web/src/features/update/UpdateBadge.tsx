import { useNavigate } from "react-router-dom";
import type { UpdateInfo } from "@/shared/api/types";
import { ROUTES } from "@/shared/config/routes";
import { useLeaveGuard } from "@/shared/forms/LeaveGuard";
import { Button } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { t } from "./i18n";

/** Пометка в шапке: есть новый выпуск панели. Проверяет сама панель, здесь только показ. */
export function UpdateBadge() {
  const navigate = useNavigate();
  const guard = useLeaveGuard();
  const { data } = useApiData<UpdateInfo>("/api/update", { interval: 15 * 60_000 });
  if (!data?.available || !data.latest) return null;
  return (
    <Button variant="head" title={t("Посмотреть, что нового, и обновить")} onClick={() => guard(() => navigate(ROUTES.update))}>
      {t("Обновление {version}", { version: data.latest.version })}
    </Button>
  );
}
