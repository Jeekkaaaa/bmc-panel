import { createContext, useContext, useId, type ReactNode } from "react";
import styles from "./Field.module.css";

interface Props {
  label: string;
  hint?: ReactNode;
  /** Ошибка этого поля: красная рамка и текст под полем. Снимать, как только поле поправили. */
  error?: string | null;
  children: ReactNode;
  inline?: boolean;
}

/** Для полей с кнопками внутри (PasswordInput): имя — только подпись, без текста кнопки. */
export interface FieldIds { labelId: string; noteId?: string; invalid: boolean }
const FieldContext = createContext<FieldIds | null>(null);
export const useFieldIds = () => useContext(FieldContext);

/** Подпись + поле. Подпись — настоящий label вокруг поля, ошибка читается вместе с ним. */
export function Field({ label, hint, error, children, inline }: Props) {
  const id = useId();
  const labelId = `${id}-label`;
  const noteId = error || hint ? `${id}-note` : undefined;
  const cls = [inline ? styles.inline : styles.field, error ? styles.invalid : ""].join(" ");
  return (
    <label className={cls}>
      <span id={labelId} className={styles.label}>{label}</span>
      <FieldContext.Provider value={{ labelId, noteId, invalid: !!error }}>{children}</FieldContext.Provider>
      {error ? <span id={noteId} role="alert" className={styles.error}>{error}</span> : hint && <span id={noteId} className={styles.hint}>{hint}</span>}
    </label>
  );
}
