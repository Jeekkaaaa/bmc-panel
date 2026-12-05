import { ROUTES } from "@/shared/config/routes";
import { t } from "./i18n";

/** Ключи подсистем из /api/state: если какая-то не в норме, у пункта меню метка. */
export type HealthKey = "cpu" | "memory" | "cooling" | "temps" | "voltages" | "psu" | "chassis" | "disks";

export interface NavItem { to: string; label: string; end?: boolean; health?: HealthKey[] }
export type NavIcon = "server" | "console" | "logs" | "bmc";
export interface NavGroup { key: string; title: string; icon: NavIcon; items: NavItem[] }

/** Меню по тому, к чему относится раздел: сам сервер, консоль, журналы, BMC. Учётка и настройки самой панели — в меню имени в шапке. */
export const NAV: NavGroup[] = [
  {
    key: "server", title: t("Сервер"), icon: "server",
    items: [
      { to: ROUTES.dashboard, label: t("Обзор"), end: true },
      { to: ROUTES.cpu, label: t("Процессоры и память"), health: ["cpu", "memory"] },
      { to: ROUTES.cooling, label: t("Охлаждение"), health: ["cooling", "temps"] },
      { to: ROUTES.power, label: t("Питание"), health: ["voltages", "psu"] },
      { to: ROUTES.storage, label: t("Хранилище"), health: ["disks"] },
      { to: ROUTES.settingsBoot, label: t("Загрузка") },
    ],
  },
  {
    key: "console", title: t("Консоль и образы"), icon: "console",
    items: [
      { to: ROUTES.console, label: t("Виртуальная консоль") },
      { to: ROUTES.media, label: t("Образы и приводы") },
    ],
  },
  {
    key: "logs", title: t("Журналы"), icon: "logs",
    items: [
      { to: ROUTES.events, label: t("События BMC") },
      { to: ROUTES.bmcLog, label: t("Входы в BMC") },
      { to: ROUTES.audit, label: t("Действия в панели") },
    ],
  },
  {
    key: "bmc", title: "BMC", icon: "bmc",
    items: [
      { to: ROUTES.settingsNetwork, label: t("Сеть и время") },
      { to: ROUTES.settingsServices, label: t("Службы") },
      { to: ROUTES.settingsUsers, label: t("Пользователи") },
      { to: ROUTES.settingsSensors, label: t("Датчики и пороги") },
      { to: ROUTES.bmcBackups, label: t("Копии настроек") },
      { to: ROUTES.bmc, label: t("Маяк и перезапуск") },
    ],
  },
];

/** Группа, к которой относится адрес; null — адреса нет в меню. */
export function groupOf(pathname: string): NavGroup | null {
  for (const g of NAV) {
    for (const i of g.items) {
      if (i.end ? pathname === i.to : pathname === i.to || pathname.startsWith(i.to + "/")) return g;
    }
  }
  return null;
}
