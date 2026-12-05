import type { RemoteMediaView } from "@/shared/api/types";
import { DataState, PageHeader } from "@/shared/ui";
import { RefreshButton } from "@/shared/forms/RefreshButton";
import { useApiData } from "@/platform/polling/useApiData";
import { DrivesPanel } from "./DrivesPanel";
import { MediaPanel } from "./MediaPanel";
import { SharePanel } from "./SharePanel";
import { t } from "./i18n";

/** Образы ISO без экрана: BMC сам подключает их к серверу с общей папки. */
export function MediaPage() {
  const remote = useApiData<RemoteMediaView>("/api/media/remote", { interval: 15_000 });
  const d = remote.data;
  return (
    <>
      <PageHeader
        path={t("Консоль и образы / Образы и приводы")}
        title={t("Образы и приводы")}
        actions={<RefreshButton run={async () => remote.reload()} label={t("Обновить")} />}
      />
      <DataState loading={remote.loading} error={remote.error} hasData={!!d} />
      {d && d.share.enabled && <DrivesPanel data={d} reload={remote.reload} />}
      {d && <SharePanel key={`${d.share.server}${d.share.path}${d.share.enabled}`} data={d} reload={remote.reload} />}
      <MediaPanel shareOn={!!d?.share.enabled} />
    </>
  );
}
