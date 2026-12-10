import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.css";

/** danger — залитая, для подтверждения в окне; caution — обводка, для списка опасных действий на странице. */
type Variant = "default" | "primary" | "danger" | "caution";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  small?: boolean;
}

export function Button({ variant = "default", small, className, type = "button", ...rest }: Props) {
  const cls = [styles.button, styles[variant], small ? styles.small : "", className ?? ""].join(" ");
  return <button type={type} className={cls} {...rest} />;
}
