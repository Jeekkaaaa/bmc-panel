import { Outlet, useLocation } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { PageHeader } from "@/shared/ui";
import { t } from "./i18n";

/** Настройки под /settings. В меню они разнесены по группам «Сервер», «BMC», «Панель»; здесь только заголовок. */
const TABS = [
  { to: ROUTES.settingsBoot, group: t("Сервер"), label: t("Загрузка") },
  { to: ROUTES.settingsSensors, group: "BMC", label: t("Датчики и пороги") },
  { to: ROUTES.settingsNetwork, group: "BMC", label: t("Сеть и время") },
  { to: ROUTES.settingsServices, group: "BMC", label: t("Службы") },
  { to: ROUTES.settingsUsers, group: "BMC", label: t("Пользователи") },
  { to: ROUTES.settingsServer, group: t("Панель"), label: t("Название и правила") },
];

export function SettingsLayout() {
  const { pathname } = useLocation();
  const tab = TABS.find((x) => pathname.startsWith(x.to));
  const title = tab?.label ?? t("Настройка");
  return (
    <>
      <PageHeader path={tab ? `${tab.group} / ${title}` : title} title={title} />
      <Outlet />
    </>
  );
}
