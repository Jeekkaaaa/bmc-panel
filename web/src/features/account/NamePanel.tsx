import { useState } from "react";
import { Field, Panel } from "@/shared/ui";
import { FormFooter } from "@/shared/forms/FormFooter";
import { useAction } from "@/shared/forms/useAction";
import { useUnsavedMark } from "@/shared/forms/unsaved";
import { apiPut } from "@/platform/api/client";
import { t } from "./i18n";
import styles from "./account.module.css";

/** Имя для входа. Открытые сеансы после смены остаются. */
export function NamePanel({ user, env, onChanged }: { user: string; env: boolean; onChanged: () => Promise<void> }) {
  const [name, setName] = useState(user);
  const action = useAction();
  useUnsavedMark(!env && name.trim() !== user);

  if (env) {
    return (
      <Panel title={t("Имя для входа")}>
        <div className={styles.body} style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <span className="mono">{user}</span><span className={styles.text}>{t("из файла настроек")}</span>
        </div>
      </Panel>
    );
  }
  const dirty = name.trim() !== user;
  const apply = async () => {
    const ok = await action.run(() => apiPut("/api/account/user", { name: name.trim() }), t("Сохранено"));
    if (ok) await onChanged();
  };
  return (
    <Panel
      title={t("Имя для входа")}
      footer={<FormFooter dirty={dirty} pending={action.pending} result={action.result} onApply={() => void apply()} onCancel={() => setName(user)} applyLabel={t("Сохранить")} />}
    >
      <div className={styles.body}>
        <Field label={t("Имя")} hint={t("до 32 символов, без пробелов и двоеточий")}>
          <input autoComplete="username" value={name} maxLength={32} onChange={(e) => setName(e.target.value)} />
        </Field>
      </div>
    </Panel>
  );
}
