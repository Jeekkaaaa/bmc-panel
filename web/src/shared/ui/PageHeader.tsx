import { createContext, Fragment, useContext, type ReactNode } from "react";
import type { Status } from "@/shared/api/types";
import { StatusIcon } from "./StatusIcon";
import styles from "./PageHeader.module.css";

export interface Fact { label: string; value: ReactNode; title?: string }

/** Кнопки, которые есть на каждой странице (консоль, питание): их кладёт каркас приложения. */
const PageToolsContext = createContext<ReactNode>(null);
export const PageToolsProvider = PageToolsContext.Provider;

interface Props {
  /** «Группа / Пункт» над заголовком */
  path: string;
  title: string;
  /** Состояние раздела: крупный заголовок со значком, как «Исправен» на обзоре */
  status?: Status;
  /** Строка под заголовком: что сейчас главное */
  lead?: ReactNode;
  /** Ключевые числа справа */
  facts?: Fact[];
  /** Кнопки самой страницы */
  actions?: ReactNode;
}

/** Шапка страницы: путь, заголовок (с состоянием — крупный), пояснение; справа общие кнопки, кнопки страницы и ключевые числа. */
export function PageHeader({ path, title, status, lead, facts, actions }: Props) {
  const tools = useContext(PageToolsContext);
  const crumbs = path.split(" / ");
  return (
    <header className={status ? styles.hero : styles.header}>
      <div className={styles.titles}>
        <div className={styles.path}>
          {crumbs.map((c, i) => <Fragment key={i}>{i > 0 && <i className={styles.dot} aria-hidden="true" />}<span>{c}</span></Fragment>)}
        </div>
        <h1 className={styles.title}>{status && <StatusIcon status={status} size={34} />}{title}</h1>
        {lead && <p className={styles.lead}>{lead}</p>}
      </div>
      {(tools || actions || facts) && (
        <div className={styles.side}>
          {tools && <div className={styles.actions}>{tools}</div>}
          {(actions || (facts && facts.length > 0)) && (
            <div className={styles.bottom}>
              {actions && <div className={styles.actions}>{actions}</div>}
              {facts && facts.length > 0 && (
                <dl className={styles.facts}>
                  {facts.map((f) => <div key={f.label} title={f.title}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}
                </dl>
              )}
            </div>
          )}
        </div>
      )}
    </header>
  );
}
