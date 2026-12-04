import { Button } from "@/shared/ui/Button";
import type { ActionResult } from "./useAction";
import styles from "./FormFooter.module.css";

interface Props {
  dirty: boolean;
  pending: boolean;
  result: ActionResult | null;
  onApply: () => void;
  onCancel: () => void;
  applyLabel?: string;
  disabled?: boolean;
}

/** «Применить», «Отменить», пометка о несохранённых изменениях и результат. */
export function FormFooter({ dirty, pending, result, onApply, onCancel, applyLabel = "Применить", disabled }: Props) {
  return (
    <>
      <Button variant="primary" disabled={!dirty || pending || disabled} onClick={onApply}>{pending ? "Применяется…" : applyLabel}</Button>
      <Button disabled={!dirty || pending} onClick={onCancel}>Отменить</Button>
      {dirty && <span className={styles.dirty}>Есть несохранённые изменения</span>}
      {result && <span role={result.ok ? "status" : "alert"} className={result.ok ? styles.ok : styles.error}>{result.text}</span>}
    </>
  );
}
