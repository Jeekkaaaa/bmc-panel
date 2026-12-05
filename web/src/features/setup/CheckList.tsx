import { StatusIcon } from "@/shared/ui";
import type { CheckStep } from "@/shared/api/types";
import { t } from "./i18n";
import { checkProgress } from "./setup";
import styles from "./Setup.module.css";

/** Пункты проверки доступа, обновляются по ходу. */
export function CheckList({ steps, running, seconds }: { steps: CheckStep[]; running: boolean; seconds?: number }) {
  const { done, total } = checkProgress(steps);
  const failed = steps.some((s) => s.state === "fail");
  const started = steps.some((s) => s.state !== "wait");
  const head = !started ? t("Что проверяем") : running ? t("Идёт проверка: {done} из {total}", { done, total }) : failed ? t("Проверка не прошла") : t("Проверка прошла");
  return (
    <div className={styles.checks}>
      <div className={styles.checksHead} aria-live="polite">
        <span>{head}</span>
        {started && seconds !== undefined && <span className="mono">{t("{s} с", { s: seconds.toFixed(1) })}</span>}
      </div>
      {steps.map((s) => (
        <div key={s.key} className={`${styles.check} ${s.state === "wait" || s.state === "skip" ? styles.wait : ""}`}>
          {s.state === "run" ? <span className={styles.spin} aria-label={t("идёт")} />
            : s.state === "ok" ? <StatusIcon status="ok" />
            : s.state === "warn" ? <StatusIcon status="warn" />
            : s.state === "fail" ? <StatusIcon status="crit" />
            : <span className={styles.dot} aria-label={s.state === "skip" ? t("не проверялось") : t("ждёт")} />}
          <div>
            <div className={styles.checkTitle}>{s.title}</div>
            <div className={styles.checkDetail} style={s.state === "fail" ? { color: "var(--crit)" } : undefined}>
              {s.state === "skip" ? t("не проверялось") : s.detail}
            </div>
          </div>
          <span className={styles.checkValue}>{s.value ?? ""}</span>
        </div>
      ))}
    </div>
  );
}
