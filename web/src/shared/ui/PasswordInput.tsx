import { useState, type InputHTMLAttributes } from "react";
import { useFieldIds } from "./Field";
import styles from "./PasswordInput.module.css";
import { t } from "./i18n";

/** Поле пароля с кнопкой «Показать»: проверить, что вставилось или набралось. */
export function PasswordInput(props: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const [shown, setShown] = useState(false);
  const ids = useFieldIds();
  return (
    <span className={styles.wrap}>
      <input aria-labelledby={ids?.labelId} aria-describedby={ids?.noteId} aria-invalid={ids?.invalid || undefined} {...props} type={shown ? "text" : "password"} spellCheck={false} />
      <button type="button" className={styles.toggle} aria-pressed={shown} onClick={() => setShown(!shown)}>
        {shown ? t("Скрыть") : t("Показать")}
      </button>
    </span>
  );
}
