import { ROUTES } from "@/shared/config/routes";

/** Ключи подсистем из /api/state: если какая-то не в норме, у пункта меню метка. */
export type HealthKey = "cpu" | "memory" | "cooling" | "temps" | "voltages" | "psu" | "chassis" | "disks";

export interface NavItem { to: string; label: string; end?: boolean; health?: HealthKey[]; update?: boolean }
export type NavIcon = "server" | "console" | "logs" | "bmc" | "panel";
export interface NavGroup { key: string; title: string; icon: NavIcon; items: NavItem[] }

/** Меню по тому, к чему относится раздел: сам сервер, консоль, журналы, BMC, панель. */
export const NAV: NavGroup[] = [
  {
    key: "server", title: "Сервер", icon: "server",
    items: [
      { to: ROUTES.dashboard, label: "Обзор", end: true },
      { to: ROUTES.cpu, label: "Процессоры и память", health: ["cpu", "memory"] },
      { to: ROUTES.cooling, label: "Охлаждение", health: ["cooling", "temps"] },
      { to: ROUTES.power, label: "Питание", health: ["voltages", "psu"] },
      { to: ROUTES.storage, label: "Хранилище", health: ["disks"] },
      { to: ROUTES.settingsBoot, label: "Загрузка" },
    ],
  },
  {
    key: "console", title: "Консоль и образы", icon: "console",
    items: [
      { to: ROUTES.console, label: "Виртуальная консоль" },
      { to: ROUTES.media, label: "Образы и приводы" },
    ],
  },
  {
    key: "logs", title: "Журналы", icon: "logs",
    items: [
      { to: ROUTES.events, label: "События BMC" },
      { to: ROUTES.bmcLog, label: "Входы в BMC" },
      { to: ROUTES.audit, label: "Действия в панели" },
    ],
  },
  {
    key: "bmc", title: "BMC", icon: "bmc",
    items: [
      { to: ROUTES.settingsNetwork, label: "Сеть и время" },
      { to: ROUTES.settingsServices, label: "Службы" },
      { to: ROUTES.settingsUsers, label: "Пользователи" },
      { to: ROUTES.settingsSensors, label: "Датчики и пороги" },
      { to: ROUTES.bmcBackups, label: "Копии настроек" },
      { to: ROUTES.bmc, label: "Маяк и перезапуск" },
    ],
  },
  {
    key: "panel", title: "Панель", icon: "panel",
    items: [
      { to: ROUTES.account, label: "Учётка" },
      { to: ROUTES.settingsServer, label: "Название и правила" },
      { to: ROUTES.update, label: "Обновление", update: true },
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
