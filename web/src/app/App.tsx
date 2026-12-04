import { ToastProvider } from "@/shared/ui";
import { SessionProvider } from "@/platform/session/SessionProvider";
import { AuthGate } from "./AuthGate";

export function App() {
  return (
    <ToastProvider>
      <SessionProvider>
        <AuthGate />
      </SessionProvider>
    </ToastProvider>
  );
}
