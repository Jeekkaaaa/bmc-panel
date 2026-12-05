import { Outlet, useLocation } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { PageHeader } from "@/shared/ui";

/** Настройки под /settings. В меню они разнесены по группам «Сервер», «BMC», «Панель»; здесь только заголовок. */
const TABS = [
  { to: ROUTES.settingsBoot, group: "Сервер", label: "Загрузка" },
  { to: ROUTES.settingsSensors, group: "BMC", label: "Датчики и пороги" },
  { to: ROUTES.settingsNetwork, group: "BMC", label: "Сеть и время" },
  { to: ROUTES.settingsServices, group: "BMC", label: "Службы" },
  { to: ROUTES.settingsUsers, group: "BMC", label: "Пользователи" },
  { to: ROUTES.settingsServer, group: "Панель", label: "Название и правила" },
];

export function SettingsLayout() {
  const { pathname } = useLocation();
  const tab = TABS.find((t) => pathname.startsWith(t.to));
  const title = tab?.label ?? "Настройка";
  return (
    <>
      <PageHeader path={tab ? `${tab.group} / ${title}` : title} title={title} />
      <Outlet />
    </>
  );
}
