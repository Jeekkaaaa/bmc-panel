import { ConfirmDialog } from "@/shared/ui";
import { actionDef, POWER_CONSEQUENCES } from "./actions";
import type { usePowerController } from "./usePowerController";
import { useSession } from "@/platform/session/SessionProvider";

type Controller = ReturnType<typeof usePowerController>;

/** Окно подтверждения выбранного действия с питанием. */
export function PowerDialog({ c }: { c: Controller }) {
  const { serverName } = useSession();
  if (!c.ask) return null;
  const def = actionDef(c.ask);
  return (
    <ConfirmDialog
      title={def.dialogTitle}
      text={def.text}
      consequences={POWER_CONSEQUENCES}
      okLabel={def.okLabel}
      danger={def.danger}
      typeToConfirm={def.typed ? serverName : undefined}
      busy={c.busy}
      error={c.error}
      onConfirm={() => void c.confirm()}
      onCancel={c.close}
    />
  );
}
