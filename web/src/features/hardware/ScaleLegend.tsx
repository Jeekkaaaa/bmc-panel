import styles from "./ScaleLegend.module.css";
import { t } from "./i18n";

/** Легенда шкалы порогов: что значат зоны и метка. */
export function ScaleLegend() {
  return (
    <span className={styles.legend} aria-hidden="true">
      <span><i className={styles.ok} />{t("норма")}</span>
      <span><i className={styles.warn} />{t("предупреждение")}</span>
      <span><i className={styles.crit} />{t("авария")}</span>
      <span><i className={styles.mark} />{t("сейчас")}</span>
    </span>
  );
}
