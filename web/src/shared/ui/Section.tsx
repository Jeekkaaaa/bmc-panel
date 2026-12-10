import { useId, type ReactNode } from "react";
import styles from "./Section.module.css";

/** Раздел страницы: заголовок вне карточек и то, что справа от него (переключатель, легенда, пояснение). */
export function Section({ title, aside, children }: { title: string; aside?: ReactNode; children: ReactNode }) {
  const id = useId();
  return (
    <section className={styles.section} aria-labelledby={id}>
      <div className={styles.head}>
        <h2 id={id} className={styles.title}>{title}</h2>
        {aside && <div className={styles.aside}>{aside}</div>}
      </div>
      {children}
    </section>
  );
}
