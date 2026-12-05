import { t } from "./i18n";

/** Состояние загрузки и ошибки для данных раздела. */
export function DataState({ loading, error, hasData }: { loading: boolean; error: string | null; hasData: boolean }) {
  if (hasData && !error) return null;
  if (error) return <div role="alert" style={{ padding: "10px 14px", color: "var(--crit)" }}>{t("Не удалось получить данные: {error}", { error })}</div>;
  if (loading) return <div style={{ padding: "10px 14px", color: "var(--muted)" }}>{t("Загрузка…")}</div>;
  return null;
}
