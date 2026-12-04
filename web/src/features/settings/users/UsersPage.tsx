import { useState } from "react";
import type { BmcUser, UsersResponse } from "@/shared/api/types";
import { Button, DataState, Panel, StatusIcon, Table, useToast } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { PRIVILEGES, UserDialog } from "./UserDialog";

export function UsersPage() {
  const { data, error, loading, reload } = useApiData<UsersResponse>("/api/users");
  const toast = useToast();
  const [editing, setEditing] = useState<BmcUser | "new" | null>(null);
  const privilegeText = (p: string) => PRIVILEGES.find((x) => x.value === p)?.label ?? p;

  return (
    <Panel
      title="Пользователи BMC"
      actions={<Button disabled={!data || data.free.length === 0} onClick={() => setEditing("new")}>Добавить</Button>}
      footer={<span className="muted" style={{ fontSize: 12, lineHeight: 1.5 }}>Вход в саму панель отдельный: пароль и одноразовый код. Учётка, отмеченная «используется панелью», нужна для связи с BMC, её нельзя выключить или понизить.</span>}
    >
      <DataState loading={loading} error={error} hasData={!!data} />
      {data && (
        <Table>
          <thead><tr><th>№</th><th>Имя</th><th>Права</th><th>IPMI по сети</th><th>Состояние</th><th></th></tr></thead>
          <tbody>
            {data.items.map((u) => (
              <tr key={u.id}>
                <td className="mono">{u.id}</td>
                <td style={{ fontWeight: 500 }}>{u.name || "—"}{u.usedByPanel && <span className="muted" style={{ fontWeight: 400 }}> · используется панелью</span>}</td>
                <td>{privilegeText(u.privilege)}</td>
                <td>{u.ipmi ? "Да" : "Нет"}</td>
                <td><span style={{ display: "inline-flex", gap: 6, alignItems: "center" }}><StatusIcon status={u.enabled ? "ok" : "off"} size={14} />{u.enabled ? "Включена" : "Выключена"}</span></td>
                <td style={{ textAlign: "right" }}><Button small aria-label={`Изменить ${u.name || `пользователя ${u.id}`}`} onClick={() => setEditing(u)}>Изменить</Button></td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {editing && data && (
        <UserDialog
          user={editing === "new" ? null : editing}
          free={data.free}
          onCancel={() => setEditing(null)}
          onDone={() => { setEditing(null); toast.show("Пользователь сохранён"); reload(); }}
        />
      )}
    </Panel>
  );
}
