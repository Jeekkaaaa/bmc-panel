import type { Inventory, NetworkInfo } from "@/shared/api/types";
import { buildInfoRows } from "./serverInfo";
import styles from "./ServerInfo.module.css";
import { t } from "./i18n";

interface Props { inventory?: Inventory; network?: NetworkInfo; error?: string | null }

/** Справка о сервере: не карточка, а спокойный список сбоку — к нему обращаются редко. */
export function ServerInfo({ inventory, network, error }: Props) {
  const rows = buildInfoRows(inventory, network);
  return (
    <section aria-labelledby="server-info">
      <h4 id="server-info" className={styles.title}>{t("Сведения о сервере")}</h4>
      <dl className={styles.list}>
        {rows.map((r) => (
          <div key={r.key}><dt>{r.key}</dt><dd className={r.mono ? "mono" : undefined}>{r.value}</dd></div>
        ))}
      </dl>
      {error && <div role="alert" className={styles.error}>{error}</div>}
    </section>
  );
}
