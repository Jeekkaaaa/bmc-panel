import { PageHeader } from "@/shared/ui";
import { BeaconPanel } from "./BeaconPanel";
import { ResetBmcPanel } from "./ResetBmcPanel";
import { DiscoverPanel } from "./DiscoverPanel";
import { t } from "./i18n";

export function BmcPage() {
  return (
    <>
      <PageHeader path={t("BMC / Маяк и перезапуск")} title={t("Маяк и перезапуск")} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: 14, alignItems: "start" }}>
        <BeaconPanel />
        <ResetBmcPanel />
        <DiscoverPanel />
      </div>
    </>
  );
}
