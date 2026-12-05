import type { Dimm } from "@/shared/api/types";
import { formatInt, formatWithUnit } from "@/shared/format/numbers";
import { Panel } from "@/shared/ui";
import { groupSlots } from "./memorySlots";
import styles from "./MemoryMap.module.css";
import { t } from "./i18n";

export function MemoryMap({ dimms, sockets }: { dimms: Dimm[]; sockets: number[] }) {
  const groups = groupSlots(dimms, sockets);
  const present = dimms.filter((d) => d.present);
  const total = present.reduce((s, d) => s + d.sizeGb, 0);
  return (
    <Panel
      title={t("Модули памяти")}
      footer={<span>{t("Итого: {total} ГБ, занято {used} из {slots} слотов", { total: formatInt(total), used: present.length, slots: groups.reduce((n, g) => n + g.slots.length, 0) })}</span>}
    >
      <div className={styles.wrap}>
        {groups.map((g) => (
          <div key={g.socket}>
            <div className={styles.socket}>CPU{g.socket}</div>
            <div className={styles.slots}>
              {g.slots.map(({ bank, dimm }) => (
                <div key={bank} className={dimm?.present ? styles.full : styles.empty} aria-label={`CPU${g.socket} ${bank}: ${dimm?.present ? t("{n} ГБ", { n: dimm.sizeGb }) : t("пусто")}`}>
                  <span className={styles.bank}>{bank}</span>
                  {dimm?.present ? (
                    <>
                      <span className={styles.size}>{t("{n} ГБ", { n: formatInt(dimm.sizeGb) })}</span>
                      <span className={styles.meta}>{dimm.vendor}</span>
                      <span className={styles.meta}>{dimm.temp === null || dimm.temp === undefined ? "—" : formatWithUnit(dimm.temp, "°C")}</span>
                    </>
                  ) : (
                    <span className={styles.meta}>{t("пусто")}</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        {groups.length === 0 && <span className="muted">{t("Нет данных о модулях")}</span>}
      </div>
    </Panel>
  );
}
