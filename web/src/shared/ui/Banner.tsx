import type { ReactNode } from "react";
import styles from "./Banner.module.css";

type Tone = "crit" | "warn" | "info";

export function Banner({ tone = "info", children }: { tone?: Tone; children: ReactNode }) {
  return (
    <div role={tone === "crit" ? "alert" : "status"} className={`${styles.banner} ${styles[tone]}`}>
      {children}
    </div>
  );
}
