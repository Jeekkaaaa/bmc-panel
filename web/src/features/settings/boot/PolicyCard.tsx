import type { PowerPolicy } from "@/shared/api/types";
import { Panel } from "@/shared/ui";
import { FormFooter } from "@/shared/forms/FormFooter";
import { useAction } from "@/shared/forms/useAction";
import { useDraft } from "@/shared/forms/useDraft";
import { apiPut } from "@/platform/api/client";
import { usePanelState } from "@/platform/state/StateProvider";
import { POLICIES } from "./options";
import styles from "./Boot.module.css";

/** Политика питания после пропадания сети. Показывается на вкладке «Загрузка» и в «Питание и напряжения». */
export function PolicyCard() {
  const { state, reload } = usePanelState();
  const policy = state?.chassis.policy;
  const { draft, setDraft, reset, dirty } = useDraft<PowerPolicy>(policy);
  const action = useAction();

  const apply = async () => {
    if (!draft) return;
    const ok = await action.run(() => apiPut("/api/policy", { policy: draft }), "Применено");
    if (ok) reload();
  };

  return (
    <Panel
      title="После пропадания питания"
      footer={<FormFooter dirty={dirty} pending={action.pending} result={action.result} onApply={() => void apply()} onCancel={reset} />}
    >
      <div className={styles.body}>
        {!draft && <span className="muted">Загрузка…</span>}
        {draft && (
          <fieldset className={styles.fieldset}>
            <legend className="visually-hidden">Политика питания</legend>
            {POLICIES.map((o) => (
              <label key={o.value} className={styles.option}>
                <input type="radio" name="power-policy" checked={draft === o.value} onChange={() => setDraft(o.value)} />
                <span><span className={styles.name}>{o.label}</span><span className={styles.hint}>{o.hint}</span></span>
              </label>
            ))}
          </fieldset>
        )}
      </div>
    </Panel>
  );
}
