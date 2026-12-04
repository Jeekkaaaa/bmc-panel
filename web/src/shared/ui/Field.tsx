import type { ReactNode } from "react";
import styles from "./Field.module.css";

interface Props {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  inline?: boolean;
}

/** Подпись + поле. Подпись — настоящий label вокруг поля. */
export function Field({ label, hint, children, inline }: Props) {
  return (
    <label className={inline ? styles.inline : styles.field}>
      <span className={styles.label}>{label}</span>
      {children}
      {hint && <span className={styles.hint}>{hint}</span>}
    </label>
  );
}
