import { Outlet } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { PageHeader, Tabs } from "@/shared/ui";
import { t } from "./i18n";

export function ConsolePage() {
  return (
    <>
      <PageHeader path={`${t("Консоль и образы")} / ${t("Виртуальная консоль")}`} title={t("Виртуальная консоль")} />
      <Tabs
        label={t("Вид консоли")}
        items={[{ to: `${ROUTES.console}/sol`, label: t("Текстовая консоль (SOL)") }, { to: `${ROUTES.console}/kvm`, label: t("Экран (KVM)") }]}
      />
      <Outlet />
    </>
  );
}
