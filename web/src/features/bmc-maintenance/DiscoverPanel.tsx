import { Panel } from "@/shared/ui";
import { usePanelState } from "@/platform/state/StateProvider";
import { DiscoverButton } from "./DiscoverButton";

export function DiscoverPanel() {
  const { state } = usePanelState();
  return (
    <Panel title="Адрес BMC" padded footer={<DiscoverButton />}>
      <div className="mono">{state?.bmc.host || "не задан"}</div>
      <span className="muted" style={{ lineHeight: 1.5 }}>
        Если связи нет три минуты, панель сама ищет BMC в своих подсетях: адрес по DHCP мог смениться.
        Чужой контроллер не подхватится, сверяются MAC и серийный номер.
      </span>
    </Panel>
  );
}
