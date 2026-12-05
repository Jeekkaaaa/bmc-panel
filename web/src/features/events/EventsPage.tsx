import { useMemo, useState } from "react";
import type { EventsResponse } from "@/shared/api/types";
import { Button, DataState, PageHeader, Panel, useToast } from "@/shared/ui";
import { useApiData } from "@/platform/polling/useApiData";
import { ClearLogDialog } from "./ClearLogDialog";
import { EventDetails } from "./EventDetails";
import { EventTable } from "./EventTable";
import { EventToolbar } from "./EventToolbar";
import { applyFilter, type EventFilter } from "./filters";
import styles from "./EventsPage.module.css";
import { apiUrl } from "@/shared/config/base";
import { t } from "./i18n";

const PAGE = 200;

export function EventsPage() {
  const { data, error, loading, reload } = useApiData<EventsResponse>("/api/events", { interval: 30000 });
  const toast = useToast();
  const [filter, setFilter] = useState<EventFilter>({ severity: "all", query: "", hideKnown: false });
  const [selected, setSelected] = useState<number | undefined>();
  const [limit, setLimit] = useState(PAGE);
  const [clearing, setClearing] = useState(false);

  const rows = useMemo(() => (data ? applyFilter(data.items, filter) : []), [data, filter]);
  const current = data?.items.find((e) => e.id === selected);

  return (
    <>
      <PageHeader
        path={`${t("Журналы")} / ${t("События BMC")}`}
        title={t("События BMC")}
        actions={
          <>
            <a href={apiUrl("/api/events.csv")} download className={styles.link}>{t("Выгрузить CSV")}</a>
            <Button disabled={!data || data.items.length === 0} onClick={() => setClearing(true)}>{t("Очистить журнал…")}</Button>
          </>
        }
      />
      <Panel
        footer={data && (
          <div className={styles.footer}>
            <span>{t("Показано {n} из {total}", { n: Math.min(rows.length, limit), total: rows.length })}</span>
            <span>{t("Журнал BMC: занято {used} из {capacity} записей", { used: data.used, capacity: data.capacity })}</span>
          </div>
        )}
      >
        <DataState loading={loading} error={error} hasData={!!data} />
        {data && (
          <>
            <EventToolbar items={data.items} filter={filter} onChange={(f) => { setFilter(f); setLimit(PAGE); }} />
            <div className={styles.split}>
              <div>
                <EventTable items={rows.slice(0, limit)} selectedId={selected} onSelect={setSelected} />
                {rows.length > limit && (
                  <div className={styles.more}><Button small onClick={() => setLimit(limit + PAGE)}>{t("Показать ещё")}</Button></div>
                )}
              </div>
              <EventDetails event={current} />
            </div>
          </>
        )}
      </Panel>
      {clearing && data && (
        <ClearLogDialog
          used={data.used}
          onCancel={() => setClearing(false)}
          onDone={() => { setClearing(false); setSelected(undefined); toast.show(t("Журнал очищен, копия сохранена в панели")); reload(); }}
        />
      )}
    </>
  );
}
