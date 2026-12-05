import { useCallback } from "react";
import type { NetworkInfo } from "@/shared/api/types";
import { Banner, DataState } from "@/shared/ui";
import { apiGet } from "@/platform/api/client";
import { RefreshButton } from "@/shared/forms/RefreshButton";
import { useApiData } from "@/platform/polling/useApiData";
import { usePanelState } from "@/platform/state/StateProvider";
import { LanChangeBanner } from "./LanChangeBanner";
import { LanForm } from "./LanForm";
import { NtpForm } from "./NtpForm";
import styles from "./Network.module.css";
import { t } from "../i18n";

export function NetworkPage() {
  const net = useApiData<NetworkInfo>("/api/network");
  const reloadNet = net.reload;
  const { reload: reloadState } = usePanelState();
  const refresh = useCallback(() => { reloadNet(); reloadState(); }, [reloadNet, reloadState]);
  return (
    <>
      <div style={{ display: "flex", justifyContent: "flex-end" }}>
        <RefreshButton run={async () => { await apiGet("/api/network?fresh=1"); refresh(); }} />
      </div>
      <LanChangeBanner onSettled={refresh} />
      <DataState loading={net.loading} error={net.error} hasData={!!net.data} />
      {net.data && (
        <div className={styles.cols}>
          <LanForm lan={net.data.lan} onApplied={refresh} />
          {net.data.ntpError ? (
            <Banner tone="warn">{t("Время и NTP не прочитаны: веб-интерфейс BMC не ответил ({error}). Сеть выше читается по IPMI и работает.", { error: net.data.ntpError })}</Banner>
          ) : (
            <NtpForm ntp={net.data.ntp} clock={net.data.clock} onApplied={refresh} />
          )}
        </div>
      )}
    </>
  );
}
