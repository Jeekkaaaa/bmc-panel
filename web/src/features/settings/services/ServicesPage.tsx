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
      title="Службы BMC"
      actions={<RefreshButton run={async () => { await apiGet("/api/services?fresh=1"); reload(); }} />}
      footer={<FormFooter dirty={dirty} pending={action.pending} result={action.result} onApply={onApply} onCancel={reset} />}
    >
      <DataState loading={loading} error={error} hasData={!!data} />
      {draft && (
        <Table>
          <thead><tr><th>Служба</th><th>Порты</th><th>Тайм-аут сеанса</th><th>Состояние</th><th>Примечание</th></tr></thead>
          <tbody>
            {draft.map((s) => (
              <tr key={s.id}>
                <td><div>{s.title}</div><div className={styles.sub}>{s.name}</div></td>
                <td className="mono">{ports(s)}</td>
                <td>
                  {s.timeout < 0 ? (
                    <span className={styles.sub}>без тайм-аута</span>
                  ) : (
                    <>
                      <label className={styles.timeout}>
                        <input
                          type="number" min={1} max={1440} aria-label={`Тайм-аут ${s.title}, минут`} className="mono"
                          value={Math.round(s.timeout / 60)}
                          onChange={(e) => change(s.id, { timeout: Math.max(60, Math.round(Number(e.target.value) * 60)) })}
                        />
                        мин
                      </label>
                      <span className={styles.sub}>{formatInt(s.timeout)} с</span>
                    </>
                  )}
                </td>
                <td>
                  <ToggleGroup
                    label={`${s.title}: состояние`}
                    value={s.enabled ? "on" : "off"}
                    options={[{ value: "on", label: "Вкл" }, { value: "off", label: "Выкл" }]}
                    onChange={(v) => change(s.id, { enabled: v === "on" })}
                  />
                </td>
                <td className={styles.sub}>
                  {s.usedByPanel ? <span className={styles.warn}>Через эту службу работает панель{!s.enabled ? ": после применения связь с BMC оборвётся" : ""}</span> : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {confirming && (
        <ConfirmDialog
          title="Выключить службу, которую использует панель?"
          text={`Вы выключаете: ${risky.map((s) => s.title).join(", ")}. Панель потеряет связь с BMC.`}
          consequences="Сервер работает дальше. Включить службу обратно можно в самом BMC или его родным веб-интерфейсом."
          okLabel="Всё равно выключить"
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
