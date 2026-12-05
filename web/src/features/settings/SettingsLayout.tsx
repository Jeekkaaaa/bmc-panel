import { Outlet, useLocation } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { PageHeader } from "@/shared/ui";

/** Разделы настройки. Переход между ними — в меню слева, здесь только заголовок раздела. */
const TABS = [
  { to: ROUTES.settingsBoot, label: "Загрузка" },
  { to: ROUTES.settingsSensors, label: "Датчики и пороги" },
  { to: ROUTES.settingsNetwork, label: "Сеть и время" },
  { to: ROUTES.settingsServices, label: "Службы" },
  { to: ROUTES.settingsUsers, label: "Пользователи" },
  { to: ROUTES.settingsServer, label: "Сервер" },
];

export function SettingsLayout() {
  const { pathname } = useLocation();
  const title = TABS.find((t) => pathname.startsWith(t.to))?.label ?? "Настройка";
  return (
    <>
      <PageHeader path={`Настройка / ${title}`} title={title} />
      <Outlet />
    </>
  );
}
