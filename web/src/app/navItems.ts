import { ROUTES } from "@/shared/config/routes";

export interface NavItem { to: string; label: string; end?: boolean }
export interface NavGroup { title: string; items: NavItem[] }

export const NAV: NavGroup[] = [
  {
    title: "СИСТЕМА",
    items: [
      { to: ROUTES.dashboard, label: "Панель", end: true },
      { to: ROUTES.cpu, label: "Процессоры и память" },
      { to: ROUTES.cooling, label: "Охлаждение" },
      { to: ROUTES.power, label: "Питание и напряжения" },
      { to: ROUTES.storage, label: "Хранилище" },
    ],
  },
  {
    title: "ЖУРНАЛЫ",
    items: [
      { to: ROUTES.events, label: "События BMC" },
      { to: ROUTES.bmcLog, label: "Входы в BMC" },
      { to: ROUTES.audit, label: "Действия в панели" },
    ],
  },
  {
    title: "НАСТРОЙКА",
    items: [
      { to: ROUTES.settingsBoot, label: "Загрузка" },
      { to: ROUTES.settingsSensors, label: "Датчики и пороги" },
      { to: ROUTES.settingsNetwork, label: "Сеть и время" },
      { to: ROUTES.settingsServices, label: "Службы" },
      { to: ROUTES.settingsUsers, label: "Пользователи" },
      { to: ROUTES.settingsServer, label: "Сервер" },
    ],
  },
  {
    title: "ОБСЛУЖИВАНИЕ",
    items: [
      { to: ROUTES.console, label: "Виртуальная консоль" },
      { to: ROUTES.media, label: "Образы и приводы" },
      { to: ROUTES.bmc, label: "BMC: маяк и перезапуск" },
      { to: ROUTES.bmcBackups, label: "Копии настроек BMC" },
      { to: ROUTES.update, label: "Обновление панели" },
    ],
  },
];
