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
        path="Журналы / События BMC"
        title="События BMC"
        actions={
          <>
            <a href={apiUrl("/api/events.csv")} download className={styles.link}>Выгрузить CSV</a>
            <Button disabled={!data || data.items.length === 0} onClick={() => setClearing(true)}>Очистить журнал…</Button>
          </>
        }
      />
      <Panel
        footer={data && (
          <div className={styles.footer}>
            <span>Показано {Math.min(rows.length, limit)} из {rows.length}</span>
            <span>Журнал BMC: занято {data.used} из {data.capacity} записей</span>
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
                  <div className={styles.more}><Button small onClick={() => setLimit(limit + PAGE)}>Показать ещё</Button></div>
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
          onDone={() => { setClearing(false); setSelected(undefined); toast.show("Журнал очищен, копия сохранена в панели"); reload(); }}
        />
      )}
    </>
  );
}
