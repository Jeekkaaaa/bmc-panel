import { useState } from "react";
import { apiPost } from "@/platform/api/client";
import { ConfirmDialog } from "@/shared/ui";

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
      title="Очистить журнал BMC?"
      text={`Все ${used} записей удалятся из BMC.`}
      consequences="Перед очисткой панель сохранит копию журнала у себя."
      okLabel="Сохранить копию и очистить"
      danger
      busy={busy}
      error={error}
      onConfirm={() => void confirm()}
      onCancel={onCancel}
    />
  );
}
