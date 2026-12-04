import type { BootConfig } from "@/shared/api/types";
import { Field, Panel } from "@/shared/ui";
import { FormFooter } from "@/shared/forms/FormFooter";
import { useAction } from "@/shared/forms/useAction";
import { useDraft } from "@/shared/forms/useDraft";
import { apiPut } from "@/platform/api/client";
import { useApiData } from "@/platform/polling/useApiData";
import { DataState } from "@/shared/ui";
import { BOOT_DEVICES } from "./options";
import { PolicyCard } from "./PolicyCard";
import styles from "./Boot.module.css";

export function BootPage() {
  const boot = useApiData<BootConfig>("/api/boot");
  const { draft, patch, reset, dirty } = useDraft(boot.data);
  const action = useAction();

  const apply = async () => {
    if (!draft) return;
    const ok = await action.run(() => apiPut("/api/boot", draft), "Применено");
    if (ok) boot.reload();
  };

  return (
    <>
      <DataState loading={boot.loading} error={boot.error} hasData={!!boot.data} />
      <div className={styles.cols}>
      {draft && (
        <Panel
          title="Следующая загрузка"
          footer={<FormFooter dirty={dirty} pending={action.pending} result={action.result} onApply={() => void apply()} onCancel={reset} />}
        >
          <div className={styles.body}>
            <fieldset className={styles.fieldset}>
              <legend className="visually-hidden">Устройство загрузки</legend>
              {BOOT_DEVICES.map((o) => (
                <label key={o.value} className={styles.option}>
                  <input type="radio" name="boot-device" checked={draft.device === o.value} onChange={() => patch({ device: o.value })} />
                  <span><span className={styles.name}>{o.label}</span><span className={styles.hint}>{o.hint}</span></span>
                </label>
              ))}
            </fieldset>
            <div className={styles.checks}>
              <Field inline label="Только на одну загрузку, потом как в BIOS">
                <input type="checkbox" checked={!draft.persistent} onChange={(e) => patch({ persistent: !e.target.checked })} />
              </Field>
              <Field inline label="Режим UEFI">
                <input type="checkbox" checked={draft.uefi} onChange={(e) => patch({ uefi: e.target.checked })} />
              </Field>
            </div>
          </div>
        </Panel>
      )}
      <PolicyCard />
      </div>
    </>
  );
}
