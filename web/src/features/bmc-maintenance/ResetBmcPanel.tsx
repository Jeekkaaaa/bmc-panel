import { useState } from "react";
import { Button, ConfirmDialog, Panel, useToast } from "@/shared/ui";
import { apiPost } from "@/platform/api/client";

export function ResetBmcPanel() {
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiPost("/api/bmc/reset", { confirm: "yes" });
      setAsking(false);
      toast.show("BMC перезапускается, связь вернётся через 1–2 минуты");
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="Перезапуск BMC" padded footer={<Button variant="danger" onClick={() => { setError(null); setAsking(true); }}>Перезапустить BMC…</Button>}>
      <span className="muted" style={{ lineHeight: 1.5 }}>
        Перезапускается только контроллер управления. Сервер работает дальше.
      </span>
      {asking && (
        <ConfirmDialog
          title="Перезапустить BMC?"
          text="Контроллер управления перезагрузится. Сервер при этом продолжит работать."
          consequences="Связь панели с BMC пропадёт на 1–2 минуты: датчики, консоль и действия с питанием будут недоступны."
          okLabel="Перезапустить"
          danger
          busy={busy}
          error={error}
          onConfirm={() => void reset()}
          onCancel={() => setAsking(false)}
        />
      )}
    </Panel>
  );
}
