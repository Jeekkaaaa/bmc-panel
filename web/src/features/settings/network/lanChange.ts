import { t } from "../i18n";
import type { LanChange, LanConfig } from "@/shared/api/types";

/** Смена ещё идёт: можно подтвердить или вернуть. */
export function isOpen(c: LanChange | null | undefined): c is LanChange {
  return !!c && (c.state === "checking" || c.state === "waiting");
}

/** Остаток до срока как «1:05»; 0:00, если срок прошёл. */
export function leftText(deadline: string, now: number): string {
  const s = Math.max(0, Math.ceil((new Date(deadline).getTime() - now) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Коротко о настройках: «DHCP» или «192.0.2.50/255.255.255.0, VLAN 401». */
export function lanText(l: LanConfig): string {
  if (l.source === "dhcp") return l.vlan ? t("DHCP, VLAN {vlan}", { vlan: l.vlan }) : "DHCP";
  return `${l.ip} / ${l.mask}${l.vlan ? t(", VLAN {vlan}", { vlan: l.vlan }) : ""}`;
}
