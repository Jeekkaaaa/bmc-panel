/** Адреса разделов. Общие для меню (app) и ссылок внутри разделов. */
export const ROUTES = {
  dashboard: "/",
  cpu: "/hardware/cpu",
  cooling: "/hardware/cooling",
  power: "/hardware/power",
  storage: "/hardware/storage",
  events: "/events",
  audit: "/audit",
  bmcLog: "/bmc-log",
  settingsBoot: "/settings/boot",
  settingsSensors: "/settings/sensors",
  settingsNetwork: "/settings/network",
  settingsServices: "/settings/services",
  settingsUsers: "/settings/users",
  settingsServer: "/settings/server",
  console: "/console",
  bmc: "/bmc",
  bmcBackups: "/bmc-backups",
  media: "/media",
  update: "/update",
  account: "/account",
} as const;

/** Ключ подсистемы из /api/state → раздел, где смотреть подробности. */
export const HEALTH_ROUTE: Record<string, string> = {
  cpu: ROUTES.cpu,
  memory: ROUTES.cpu,
  cooling: ROUTES.cooling,
  temps: ROUTES.cooling,
  voltages: ROUTES.power,
  psu: ROUTES.power,
  chassis: ROUTES.power,
  disks: ROUTES.storage,
};
