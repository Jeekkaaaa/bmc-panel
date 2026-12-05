import type { Inventory, NetworkInfo } from "@/shared/api/types";
import { formatInt, formatNumber, formatUptimeHours } from "@/shared/format/numbers";
import { pluralForm } from "@/shared/i18n";
import { t } from "./i18n";

export interface InfoRow { key: string; value: string; mono?: boolean }

function cpuLine(inv: Inventory): string {
  const present = inv.cpus.filter((c) => c.present);
  if (present.length === 0) return "—";
  const first = present[0];
  const same = present.every((c) => c.model === first?.model);
  const ghz = first ? `${formatNumber((first.mhz || 0) / 1000)} ${t("ГГц")}` : "";
  return same ? `${present.length} × ${first?.model}, ${ghz}` : present.map((c) => c.model).join(", ");
}

function memoryLine(inv: Inventory): string {
  const present = inv.dimms.filter((d) => d.present);
  if (present.length === 0) return "—";
  const total = present.reduce((sum, d) => sum + d.sizeGb, 0);
  const mhz = present[0]?.mhz;
  const modules = t(pluralForm(present.length, "модуль", "модуля", "модулей"));
  return `${formatInt(total)} ${t("ГБ")}, ${present.length} ${modules}${mhz ? `, ${formatInt(mhz)} ${t("МГц")}` : ""}`;
}

export function buildInfoRows(inv: Inventory | undefined, net: NetworkInfo | undefined, powerOnHours: number | undefined): InfoRow[] {
  return [
    { key: t("Модель"), value: inv ? [inv.product, inv.board].filter(Boolean).join(", ") : "…" },
    { key: t("Серийный номер"), value: inv?.serial ?? "…", mono: true },
    { key: t("Процессоры"), value: inv ? cpuLine(inv) : "…" },
    { key: t("Память"), value: inv ? memoryLine(inv) : "…" },
    { key: t("Прошивка BMC"), value: inv ? inv.fwBuild ? t("{fw}, сборка {build}", { fw: inv.firmware, build: inv.fwBuild }) : inv.firmware : "…" },
    { key: t("Адрес BMC"), value: net ? `${net.lan.ip} · ${net.lan.mac}` : "…", mono: true },
    { key: t("Наработка"), value: powerOnHours === undefined ? "…" : formatUptimeHours(powerOnHours) },
  ];
}
