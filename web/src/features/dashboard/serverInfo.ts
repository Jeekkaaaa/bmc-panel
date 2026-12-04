import type { Inventory, NetworkInfo } from "@/shared/api/types";
import { formatInt, formatNumber, formatUptimeHours } from "@/shared/format/numbers";

export interface InfoRow { key: string; value: string; mono?: boolean }

function cpuLine(inv: Inventory): string {
  const present = inv.cpus.filter((c) => c.present);
  if (present.length === 0) return "—";
  const first = present[0];
  const same = present.every((c) => c.model === first?.model);
  const ghz = first ? `${formatNumber((first.mhz || 0) / 1000)} ГГц` : "";
  return same ? `${present.length} × ${first?.model}, ${ghz}` : present.map((c) => c.model).join(", ");
}

function memoryLine(inv: Inventory): string {
  const present = inv.dimms.filter((d) => d.present);
  if (present.length === 0) return "—";
  const total = present.reduce((sum, d) => sum + d.sizeGb, 0);
  const mhz = present[0]?.mhz;
  return `${formatInt(total)} ГБ, ${present.length} модулей${mhz ? `, ${formatInt(mhz)} МГц` : ""}`;
}

export function buildInfoRows(inv: Inventory | undefined, net: NetworkInfo | undefined, powerOnHours: number | undefined): InfoRow[] {
  return [
    { key: "Модель", value: inv ? [inv.product, inv.board].filter(Boolean).join(", ") : "…" },
    { key: "Серийный номер", value: inv?.serial ?? "…", mono: true },
    { key: "Процессоры", value: inv ? cpuLine(inv) : "…" },
    { key: "Память", value: inv ? memoryLine(inv) : "…" },
    { key: "Прошивка BMC", value: inv ? `${inv.firmware}${inv.fwBuild ? `, сборка ${inv.fwBuild}` : ""}` : "…" },
    { key: "Адрес BMC", value: net ? `${net.lan.ip} · ${net.lan.mac}` : "…", mono: true },
    { key: "Наработка", value: powerOnHours === undefined ? "…" : formatUptimeHours(powerOnHours) },
  ];
}
