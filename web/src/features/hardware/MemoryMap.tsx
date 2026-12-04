import type { Dimm } from "@/shared/api/types";
import { formatInt, formatWithUnit } from "@/shared/format/numbers";
import { Panel } from "@/shared/ui";
import { groupSlots } from "./memorySlots";
import styles from "./MemoryMap.module.css";

export function MemoryMap({ dimms, sockets }: { dimms: Dimm[]; sockets: number[] }) {
  const groups = groupSlots(dimms, sockets);
  const present = dimms.filter((d) => d.present);
  const total = present.reduce((s, d) => s + d.sizeGb, 0);
  return (
    <Panel
      title="Модули памяти"
      footer={<span>Итого: {formatInt(total)}&nbsp;ГБ, занято {present.length} из {groups.reduce((n, g) => n + g.slots.length, 0)} слотов</span>}
    >
      <div className={styles.wrap}>
        {groups.map((g) => (
          <div key={g.socket}>
            <div className={styles.socket}>CPU{g.socket}</div>
            <div className={styles.slots}>
              {g.slots.map(({ bank, dimm }) => (
                <div key={bank} className={dimm?.present ? styles.full : styles.empty} aria-label={`CPU${g.socket} ${bank}: ${dimm?.present ? `${dimm.sizeGb} ГБ` : "пусто"}`}>
                  <span className={styles.bank}>{bank}</span>
                  {dimm?.present ? (
                    <>
                      <span className={styles.size}>{formatInt(dimm.sizeGb)}&nbsp;ГБ</span>
                      <span className={styles.meta}>{dimm.vendor}</span>
                      <span className={styles.meta}>{dimm.temp === null || dimm.temp === undefined ? "—" : formatWithUnit(dimm.temp, "°C")}</span>
                    </>
                  ) : (
                    <span className={styles.meta}>пусто</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
        {groups.length === 0 && <span className="muted">Нет данных о модулях</span>}
      </div>
    </Panel>
  );
}
