import type { ButtonHTMLAttributes } from "react";
import styles from "./Button.module.css";

type Variant = "default" | "primary" | "danger" | "head";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  small?: boolean;
}

export function Button({ variant = "default", small, className, type = "button", ...rest }: Props) {
  const cls = [styles.button, styles[variant], small ? styles.small : "", className ?? ""].join(" ");
  return <button type={type} className={cls} {...rest} />;
}
