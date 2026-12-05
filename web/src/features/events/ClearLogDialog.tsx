import { useState } from "react";
import { apiPost } from "@/platform/api/client";
import { ConfirmDialog } from "@/shared/ui";
import { t } from "./i18n";

interface Props { used: number; onDone: () => void; onCancel: () => void }

export function ClearLogDialog({ used, onDone, onCancel }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const confirm = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiPost("/api/events/clear", { confirm: "yes" });
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <ConfirmDialog
      title={t("Очистить журнал BMC?")}
      text={t("Все {n} записей удалятся из BMC.", { n: used })}
      consequences={t("Перед очисткой панель сохранит копию журнала у себя.")}
      okLabel={t("Сохранить копию и очистить")}
      danger
      busy={busy}
      error={error}
      onConfirm={() => void confirm()}
      onCancel={onCancel}
    />
  );
}
