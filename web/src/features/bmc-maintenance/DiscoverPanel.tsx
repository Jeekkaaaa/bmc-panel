import { Panel } from "@/shared/ui";
import { usePanelState } from "@/platform/state/StateProvider";
import { DiscoverButton } from "./DiscoverButton";
import { t } from "./i18n";

export function DiscoverPanel() {
  const { state } = usePanelState();
  return (
    <Panel title={t("Адрес BMC")} padded footer={<DiscoverButton />}>
      <div className="mono">{state?.bmc.fake ? t("заглушка BMC") : state?.bmc.host || t("не задан")}</div>
      <span className="muted" style={{ lineHeight: 1.5 }}>
        {t("Если связи нет три минуты, панель сама ищет BMC в своих подсетях: адрес по DHCP мог смениться.")}{" "}
        {t("Чужой контроллер не подхватится, сверяются MAC и серийный номер.")}
      </span>
    </Panel>
  );
}
