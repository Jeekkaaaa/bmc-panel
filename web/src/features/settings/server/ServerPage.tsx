import type { ServerInfo } from "@/shared/api/types";
import { DataState, Field, Panel } from "@/shared/ui";
import { FormFooter } from "@/shared/forms/FormFooter";
import { useAction } from "@/shared/forms/useAction";
import { useDraft } from "@/shared/forms/useDraft";
import { apiPut } from "@/platform/api/client";
import { useApiData } from "@/platform/polling/useApiData";
import { useSession } from "@/platform/session/SessionProvider";
import { t } from "../i18n";

const ATX_HINT: Record<ServerInfo["atx"], string> = {
  auto: t("включены, если плата узнана как Lenovo RD450x"),
  on: t("датчики БП, датчик воздуха на входе и ошибка видео при загрузке показываются как известные"),
  off: t("все датчики и записи журнала считаются настоящими"),
};

/** Название сервера и правила сборки RD450x в корпусе ATX. */
export function ServerPage() {
  const info = useApiData<ServerInfo>("/api/server");
  return (
    <>
      <DataState loading={info.loading} error={info.error} hasData={!!info.data} />
      {info.data && <ServerForm info={info.data} onApplied={info.reload} />}
    </>
  );
}

function ServerForm({ info, onApplied }: { info: ServerInfo; onApplied: () => void }) {
  const { setServerName } = useSession();
  const { draft, patch, reset, dirty } = useDraft({ name: info.name, atx: info.atx });
  const action = useAction();
  if (!draft) return null;

  const apply = async () => {
    const ok = await action.run(() => apiPut("/api/server", { name: draft.name.trim(), atx: draft.atx }), t("Сохранено"));
    if (ok) { setServerName(draft.name.trim()); onApplied(); }
  };

  return (
    <Panel
      title={t("Этот сервер")}
      footer={<FormFooter dirty={dirty} pending={action.pending} result={action.result} disabled={!draft.name.trim()} onApply={() => void apply()} onCancel={reset} />}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 14, maxWidth: 480 }}>
        <Field label={t("Название")} hint={t("видно в шапке и во вкладке; его же вводят, чтобы снять питание или восстановить настройки BMC")}>
          <input value={draft.name} maxLength={40} onChange={(e) => patch({ name: e.target.value })} />
        </Field>
        <Field label={t("Модель по FRU")}><span className="mono">{info.product || <span className="muted">{t("ещё не прочитана")}</span>}</span></Field>
        <Field
          label={t("Правила сборки RD450x в корпусе ATX")}
          hint={info.atxActive ? t("{hint}. Сейчас включены.", { hint: ATX_HINT[draft.atx] }) : t("{hint}. Сейчас выключены.", { hint: ATX_HINT[draft.atx] })}
        >
          <select value={draft.atx} onChange={(e) => patch({ atx: e.target.value as ServerInfo["atx"] })}>
            <option value="auto">{t("Сами по модели")}</option>
            <option value="on">{t("Включены")}</option>
            <option value="off">{t("Выключены")}</option>
          </select>
        </Field>
      </div>
    </Panel>
  );
}
