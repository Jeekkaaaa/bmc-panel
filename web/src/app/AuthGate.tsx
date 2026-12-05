import type { ReactNode } from "react";
import { LangSwitch } from "@/shared/ui";
import { StateProvider } from "@/platform/state/StateProvider";
import { useSession } from "@/platform/session/SessionProvider";
import { SetupWizard } from "@/features/setup";
import { AppRoutes } from "./AppRoutes";
import { LoginPage } from "./LoginPage";
import { Shell } from "./Shell";
import { t } from "./i18n";

export function AuthGate() {
  const { phase, setup } = useSession();
  if (phase === "loading") return <div style={{ padding: 24, color: "var(--muted)" }}>{t("Загрузка…")}</div>;
  // Учётки ещё нет — мастер с первого шага; учётка есть, а BMC не задан — мастер после входа.
  if (phase === "anon" && setup && !setup.account) return <WithLang><SetupWizard /></WithLang>;
  if (phase === "anon") return <WithLang><LoginPage /></WithLang>;
  if (setup?.needed) return <WithLang><SetupWizard /></WithLang>;
  return (
    <StateProvider>
      <Shell>
        <AppRoutes />
      </Shell>
    </StateProvider>
  );
}

/** До входа меню под именем нет — язык выбирается в углу страницы. */
function WithLang({ children }: { children: ReactNode }) {
  return (
    <>
      <LangSwitch className="lang-corner" />
      {children}
    </>
  );
}
