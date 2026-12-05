import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AccountPage } from "@/features/account";
import { NotFoundPage } from "./NotFoundPage";
import { AuditPage } from "@/features/audit";
import { BmcPage } from "@/features/bmc-maintenance";
import { BmcLogPage } from "@/features/bmc-log";
import { BackupsPage } from "@/features/bmc-backups";
import { MediaPage } from "@/features/media";
import { UpdatePage } from "@/features/update";
import { ConsolePage, KvmTab } from "@/features/console";
import { DashboardPage } from "@/features/dashboard";
import { EventsPage } from "@/features/events";
import { CoolingPage, CpuMemoryPage, PowerVoltagePage, StoragePage } from "@/features/hardware";
import { PowerActions } from "@/features/power";
import { BootPage, NetworkPage, PolicyCard, SensorsPage, ServerPage, ServicesPage, SettingsLayout, UsersPage } from "@/features/settings";

// Терминал (xterm) тяжёлый — грузим только при открытии консоли.
const SolTab = lazy(() => import("@/features/console/SolTab").then((m) => ({ default: m.SolTab })));

/** Маршруты. Компоненты одной фичи, нужные другой, собираем здесь и передаём пропом. */
export function AppRoutes() {
  return (
    <Routes>
      <Route index element={<DashboardPage />} />
      <Route path="hardware/cpu" element={<CpuMemoryPage />} />
      <Route path="hardware/cooling" element={<CoolingPage />} />
      <Route path="hardware/power" element={<PowerVoltagePage actions={<PowerActions />} policy={<PolicyCard />} />} />
      <Route path="hardware/storage" element={<StoragePage />} />
      <Route path="events" element={<EventsPage />} />
      <Route path="audit" element={<AuditPage />} />
      <Route path="bmc-log" element={<BmcLogPage />} />
      <Route path="bmc-backups" element={<BackupsPage />} />
      <Route path="media" element={<MediaPage />} />
      <Route path="update" element={<UpdatePage />} />
      <Route path="settings" element={<SettingsLayout />}>
        <Route index element={<Navigate to="boot" replace />} />
        <Route path="boot" element={<BootPage />} />
        <Route path="sensors" element={<SensorsPage />} />
        <Route path="network" element={<NetworkPage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="server" element={<ServerPage />} />
      </Route>
      <Route path="console" element={<ConsolePage />}>
        <Route index element={<Navigate to="sol" replace />} />
        <Route path="sol" element={<Suspense fallback={null}><SolTab /></Suspense>} />
        <Route path="kvm" element={<KvmTab />} />
      </Route>
      <Route path="bmc" element={<BmcPage />} />
      <Route path="account" element={<AccountPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
