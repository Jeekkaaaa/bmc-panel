import type { BmcService } from "@/shared/api/types";
import { t } from "../i18n";

export function changedServices(server: BmcService[], draft: BmcService[]): BmcService[] {
  return draft.filter((d) => {
    const s = server.find((x) => x.id === d.id);
    return s && (s.enabled !== d.enabled || s.timeout !== d.timeout);
  });
}

/** Службы, через которые работает панель и которые пользователь выключает. */
export function dangerousChanges(server: BmcService[], draft: BmcService[]): BmcService[] {
  return changedServices(server, draft).filter((d) => d.usedByPanel && !d.enabled && server.find((x) => x.id === d.id)?.enabled);
}

export function ports(s: Pick<BmcService, "nsPort" | "secPort">): string {
  const parts = [s.nsPort > 0 ? String(s.nsPort) : "", s.secPort > 0 ? t("{port} (защищён)", { port: s.secPort }) : ""].filter(Boolean);
  return parts.join(" · ") || "—";
}
