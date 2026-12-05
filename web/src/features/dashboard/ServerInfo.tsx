import type { Inventory, NetworkInfo } from "@/shared/api/types";
import { Panel, Table } from "@/shared/ui";
import { buildInfoRows } from "./serverInfo";
import { t } from "./i18n";

interface Props { inventory?: Inventory; network?: NetworkInfo; powerOnHours?: number; error?: string | null }

export function ServerInfo({ inventory, network, powerOnHours, error }: Props) {
  const rows = buildInfoRows(inventory, network, powerOnHours);
  return (
    <Panel title={t("Сведения о сервере")}>
      <Table kv>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key}>
              <td>{r.key}</td>
              <td className={r.mono ? "mono" : undefined}>{r.value}</td>
            </tr>
          ))}
        </tbody>
      </Table>
      {error && <div role="alert" style={{ padding: "8px 14px", color: "var(--crit)" }}>{error}</div>}
    </Panel>
  );
}
