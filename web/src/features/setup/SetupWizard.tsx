import { useState } from "react";
import { Banner } from "@/shared/ui";
import type { SetupCheck } from "@/shared/api/types";
import { useSession } from "@/platform/session/SessionProvider";
import { AccountStep } from "./AccountStep";
import { SearchStep, type Target } from "./SearchStep";
import { AccessStep } from "./AccessStep";
import { DoneStep } from "./DoneStep";
import { t } from "./i18n";
import { STEPS } from "./setup";
import styles from "./Setup.module.css";

/** Первичная настройка: учётка панели → поиск BMC → доступ с живой проверкой → готово. */
export function SetupWizard() {
  const { setup, serverName } = useSession();
  const [step, setStep] = useState(setup && !setup.account ? 0 : 1);
  const [target, setTarget] = useState<Target | null>(null);
  const [check, setCheck] = useState<SetupCheck | null>(null);

  return (
    <div className={styles.wrap}>
      <main className={styles.card} aria-labelledby="setup-title">
        <header className={styles.head}>
          <span className={styles.server}>{serverName || "bmc-panel"}</span>
          <span className={styles.headTitle}>{t("Первичная настройка панели")}</span>
        </header>
        <ol className={styles.steps} aria-label={t("Шаги настройки")}>
          {STEPS.map((name, i) => (
            <li
              key={name}
              className={`${styles.step} ${i < step ? styles.stepDone : ""} ${i === step ? styles.stepNow : ""}`}
              aria-current={i === step ? "step" : undefined}
            >
              <span className={styles.stepNo}>{i < step ? t("готово") : t("шаг {n}", { n: i + 1 })}</span>
              <span className={styles.stepName}>{name}</span>
            </li>
          ))}
        </ol>
        {setup?.fake && (
          <div style={{ padding: "12px 20px 0" }}>
            <Banner tone="info">{t("Заглушка: поиск и проверка ненастоящие. Пароль BMC «wrong» показывает ошибку проверки.")}</Banner>
          </div>
        )}
        {step === 0 && <AccountStep onDone={() => setStep(1)} />}
        {step === 1 && <SearchStep subnets={setup?.subnets ?? []} picked={target} onPick={(t) => { setTarget(t); setStep(2); }} />}
        {step === 2 && target && (
          <AccessStep target={target} onBack={() => setStep(1)} onDone={(c) => { setCheck(c); setStep(3); }} />
        )}
        {step === 3 && target && check && <DoneStep target={target} check={check} />}
      </main>
    </div>
  );
}
