import { PageHeader } from "@/shared/ui";
import { BeaconPanel } from "./BeaconPanel";
import { ResetBmcPanel } from "./ResetBmcPanel";
import { DiscoverPanel } from "./DiscoverPanel";

export function BmcPage() {
  return (
    <>
      <PageHeader path="Обслуживание / BMC" title="BMC: маяк, перезапуск, адрес" />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(360px, 1fr))", gap: 14, alignItems: "start" }}>
        <BeaconPanel />
        <ResetBmcPanel />
        <DiscoverPanel />
      </div>
    </>
  );
}
