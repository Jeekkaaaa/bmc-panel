import type { ServerInfo } from "@/shared/api/types";
import { DataState, Field, Panel } from "@/shared/ui";
import { FormFooter } from "@/shared/forms/FormFooter";
import { useAction } from "@/shared/forms/useAction";
import { useDraft } from "@/shared/forms/useDraft";
import { apiPut } from "@/platform/api/client";
import { useApiData } from "@/platform/polling/useApiData";
import { useSession } from "@/platform/session/SessionProvider";

const ATX_HINT: Record<ServerInfo["atx"], string> = {
  auto: "включены, если плата узнана как Lenovo RD450x",
  on: "датчики БП, датчик воздуха на входе и ошибка видео при загрузке показываются как известные",
  off: "все датчики и записи журнала считаются настоящими",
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
    const ok = await action.run(() => apiPut("/api/server", { name: draft.name.trim(), atx: draft.atx }), "Сохранено");
    if (ok) { setServerName(draft.name.trim()); onApplied(); }
  };

  return (
    <Panel
      title="Этот сервер"
      footer={<FormFooter dirty={dirty} pending={action.pending} result={action.result} disabled={!draft.name.trim()} onApply={() => void apply()} onCancel={reset} />}
    >
      <div style={{ display: "flex", flexDirection: "column", gap: 12, padding: 14, maxWidth: 480 }}>
        <Field label="Название" hint="видно в шапке и во вкладке; его же вводят, чтобы снять питание или восстановить настройки BMC">
          <input value={draft.name} maxLength={40} onChange={(e) => patch({ name: e.target.value })} />
        </Field>
        <Field label="Модель по FRU"><span className="mono">{info.product || <span className="muted">ещё не прочитана</span>}</span></Field>
        <Field
          label="Правила сборки RD450x в корпусе ATX"
          hint={`${ATX_HINT[draft.atx]}. Сейчас ${info.atxActive ? "включены" : "выключены"}.`}
        >
          <select value={draft.atx} onChange={(e) => patch({ atx: e.target.value as ServerInfo["atx"] })}>
            <option value="auto">Сами по модели</option>
            <option value="on">Включены</option>
            <option value="off">Выключены</option>
          </select>
        </Field>
      </div>
    </Panel>
  );
}
