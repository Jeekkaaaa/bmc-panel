import styles from "./ToggleGroup.module.css";

interface Option<T extends string> { value: T; label: string }

interface Props<T extends string> {
  value: T;
  options: Array<Option<T>>;
  onChange: (value: T) => void;
  label: string;
  disabled?: boolean;
}

/** Двухпозиционная (или многопозиционная) кнопка вместо тумблера. */
export function ToggleGroup<T extends string>({ value, options, onChange, label, disabled }: Props<T>) {
  return (
    <span role="group" aria-label={label} className={styles.group}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          disabled={disabled}
          aria-pressed={o.value === value}
          className={o.value === value ? styles.on : styles.off}
          onClick={() => o.value !== value && onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </span>
  );
}
