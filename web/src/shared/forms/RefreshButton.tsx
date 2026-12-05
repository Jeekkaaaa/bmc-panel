import { useState } from "react";
import { Button } from "@/shared/ui";
import { t } from "./i18n";

/**
 * Кнопка «перечитать у BMC». Веб BMC хрупкий, поэтому панель держит его данные в кэше,
 * а свежие берёт только по этой кнопке.
 */
export function RefreshButton({ run, label = t("Перечитать у BMC") }: { run: () => Promise<unknown>; label?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const click = async () => {
    setBusy(true);
    setError(null);
    try {
      await run();
    } catch (e) {
      setError(e instanceof Error ? e.message : t("Не удалось"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
      {error && <span role="alert" style={{ color: "var(--crit)", fontSize: 12 }}>{error}</span>}
      <Button small disabled={busy} onClick={() => void click()}>{busy ? t("Читаю…") : label}</Button>
    </span>
  );
}
