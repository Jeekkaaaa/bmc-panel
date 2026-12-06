import type { BmcEvent } from "@/shared/api/types";
import { formatDateTime } from "./dates";
import { t } from "./i18n";

/**
 * Склейка повторов в журнале BMC. Когда показание держится у самого порога, BMC пишет пары
 * «тревога — снова в норме» по одному датчику десятки раз. Идущие подряд записи одного датчика
 * об одном пороге показываются одной строкой; раскрыв её, видно все записи.
 */

/** Сколько записей подряд склеивать: две тревоги и два возврата в норму. */
export const FLAP_MIN = 4;

export type EventRow =
  | { kind: "event"; event: BmcEvent }
  | { kind: "flap"; key: string; events: BmcEvent[]; newest: BmcEvent; oldest: BmcEvent; alarms: number };

/** items — от новых к старым, как их показывает журнал. */
export function groupFlaps(items: BmcEvent[]): EventRow[] {
  const out: EventRow[] = [];
  let i = 0;
  while (i < items.length) {
    const first = items[i] as BmcEvent;
    const same = (e: BmcEvent | undefined) => !!e && !!first.threshold && e.sensor === first.sensor && e.threshold === first.threshold;
    let j = i + 1;
    while (same(items[j])) j++;
    const run = items.slice(i, j);
    const oldest = run[run.length - 1] ?? first;
    if (run.length >= FLAP_MIN) {
      out.push({
        kind: "flap", key: `${oldest.id}-${first.id}`, events: run, newest: first, oldest,
        alarms: run.filter((e) => e.asserted).length,
      });
    } else {
      for (const e of run) out.push({ kind: "event", event: e });
    }
    i = j;
  }
  return out;
}

/** «То тревога, то норма: 6 раз с 05.12 03:26» — подпись склеенной строки. */
export function flapSummary(row: Extract<EventRow, { kind: "flap" }>): string {
  const { oldest } = row;
  return oldest.time
    ? t("то тревога, то норма: {n} раз с {from}", { n: row.alarms, from: formatDateTime(oldest.time) })
    : t("то тревога, то норма: {n} раз", { n: row.alarms });
}

/** Номера записей группы для подсказки: «185–195». */
export function flapIds(row: Extract<EventRow, { kind: "flap" }>): string {
  return `${row.oldest.id}–${row.newest.id}`;
}
