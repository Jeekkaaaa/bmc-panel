import { useState } from "react";
import type { BmcService } from "@/shared/api/types";
import { formatInt } from "@/shared/format/numbers";
import { ConfirmDialog, DataState, Panel, Table, ToggleGroup } from "@/shared/ui";
import { FormFooter } from "@/shared/forms/FormFooter";
import { useAction } from "@/shared/forms/useAction";
import { useDraft } from "@/shared/forms/useDraft";
import { apiGet, apiPut } from "@/platform/api/client";
import { RefreshButton } from "@/shared/forms/RefreshButton";
import { useApiData } from "@/platform/polling/useApiData";
import { changedServices, dangerousChanges, ports } from "./changes";
import styles from "./Services.module.css";
import { t } from "../i18n";

export function ServicesPage() {
  const { data, error, loading, reload } = useApiData<BmcService[]>("/api/services");
  const { draft, setDraft, reset, dirty } = useDraft(data);
  const action = useAction();
  const [confirming, setConfirming] = useState(false);

  const change = (id: number, p: Partial<BmcService>) => setDraft((draft ?? []).map((s) => (s.id === id ? { ...s, ...p } : s)));

  const apply = async () => {
    if (!data || !draft) return;
    const todo = changedServices(data, draft);
    const ok = await action.run(async () => {
      for (const s of todo) await apiPut(`/api/services/${s.id}`, { enabled: s.enabled, timeout: s.timeout });
    });
    setConfirming(false);
    reload();
    return ok;
  };

  const onApply = () => {
    if (data && draft && dangerousChanges(data, draft).length > 0) setConfirming(true);
    else void apply();
  };

  const risky = data && draft ? dangerousChanges(data, draft) : [];

  return (
    <Panel
      title={t("Службы BMC")}
      actions={<RefreshButton run={async () => { await apiGet("/api/services?fresh=1"); reload(); }} />}
      footer={<FormFooter dirty={dirty} pending={action.pending} result={action.result} onApply={onApply} onCancel={reset} />}
    >
      <DataState loading={loading} error={error} hasData={!!data} />
      {draft && (
        <Table>
          <thead><tr><th>{t("Служба")}</th><th>{t("Порты")}</th><th>{t("Тайм-аут сеанса")}</th><th>{t("Состояние")}</th><th>{t("Примечание")}</th></tr></thead>
          <tbody>
            {draft.map((s) => (
              <tr key={s.id}>
                <td><div>{s.title}</div><div className={styles.sub}>{s.name}</div></td>
                <td className="mono">{ports(s)}</td>
                <td>
                  {s.timeout < 0 ? (
                    <span className={styles.sub}>{t("без тайм-аута")}</span>
                  ) : (
                    <>
                      <label className={styles.timeout}>
                        <input
                          type="number" min={1} max={1440} aria-label={t("Тайм-аут {title}, минут", { title: s.title })} className="mono"
                          value={Math.round(s.timeout / 60)}
                          onChange={(e) => change(s.id, { timeout: Math.max(60, Math.round(Number(e.target.value) * 60)) })}
                        />
                        {t("мин")}
                      </label>
                      <span className={styles.sub}>{t("{n} с", { n: formatInt(s.timeout) })}</span>
                    </>
                  )}
                </td>
                <td>
                  <ToggleGroup
                    label={t("{title}: состояние", { title: s.title })}
                    value={s.enabled ? "on" : "off"}
                    options={[{ value: "on", label: t("Вкл") }, { value: "off", label: t("Выкл") }]}
                    onChange={(v) => change(s.id, { enabled: v === "on" })}
                  />
                </td>
                <td className={styles.sub}>
                  {s.usedByPanel ? <span className={styles.warn}>{s.enabled ? t("Через эту службу работает панель") : t("Через эту службу работает панель: после применения связь с BMC оборвётся")}</span> : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {confirming && (
        <ConfirmDialog
          title={t("Выключить службу, которую использует панель?")}
          text={t("Вы выключаете: {list}. Панель потеряет связь с BMC.", { list: risky.map((s) => s.title).join(", ") })}
          consequences={t("Сервер работает дальше. Включить службу обратно можно в самом BMC или его родным веб-интерфейсом.")}
          okLabel={t("Всё равно выключить")}
          danger
          busy={action.pending}
          error={action.result && !action.result.ok ? action.result.text : null}
          onConfirm={() => void apply()}
          onCancel={() => setConfirming(false)}
        />
      )}
    </Panel>
  );
}
