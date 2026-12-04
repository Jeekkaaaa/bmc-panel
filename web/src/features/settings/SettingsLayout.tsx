import { Outlet } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { PageHeader, Tabs, type TabItem } from "@/shared/ui";

const TABS: TabItem[] = [
  { to: ROUTES.settingsBoot, label: "Загрузка" },
  { to: ROUTES.settingsSensors, label: "Датчики и пороги" },
  { to: ROUTES.settingsNetwork, label: "Сеть и время" },
  { to: ROUTES.settingsServices, label: "Службы" },
  { to: ROUTES.settingsUsers, label: "Пользователи" },
  { to: ROUTES.settingsServer, label: "Сервер" },
];

export function SettingsLayout() {
  return (
    <>
      <PageHeader path="Настройка" title="Настройка" />
      <Tabs items={TABS} label="Вкладки настройки" />
      <Outlet />
    </>
  );
}
