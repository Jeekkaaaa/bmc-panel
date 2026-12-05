import { Outlet } from "react-router-dom";
import { ROUTES } from "@/shared/config/routes";
import { PageHeader, Tabs } from "@/shared/ui";

export function ConsolePage() {
  return (
    <>
      <PageHeader path="Консоль и образы / Виртуальная консоль" title="Виртуальная консоль" />
      <Tabs
        label="Вид консоли"
        items={[{ to: `${ROUTES.console}/sol`, label: "Текстовая консоль (SOL)" }, { to: `${ROUTES.console}/kvm`, label: "Экран (KVM)" }]}
      />
      <Outlet />
    </>
  );
}
