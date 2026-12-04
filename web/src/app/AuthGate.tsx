import { StateProvider } from "@/platform/state/StateProvider";
import { useSession } from "@/platform/session/SessionProvider";
import { SetupWizard } from "@/features/setup";
import { AppRoutes } from "./AppRoutes";
import { LoginPage } from "./LoginPage";
import { Shell } from "./Shell";

export function AuthGate() {
  const { phase, setup } = useSession();
  if (phase === "loading") return <div style={{ padding: 24, color: "var(--muted)" }}>Загрузка…</div>;
  // Учётки ещё нет — мастер с первого шага; учётка есть, а BMC не задан — мастер после входа.
  if (phase === "anon" && setup && !setup.account) return <SetupWizard />;
  if (phase === "anon") return <LoginPage />;
  if (setup?.needed) return <SetupWizard />;
  return (
    <StateProvider>
      <Shell>
        <AppRoutes />
      </Shell>
    </StateProvider>
  );
}
