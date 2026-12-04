/** Состояние загрузки и ошибки для данных раздела. */
export function DataState({ loading, error, hasData }: { loading: boolean; error: string | null; hasData: boolean }) {
  if (hasData && !error) return null;
  if (error) return <div role="alert" style={{ padding: "10px 14px", color: "var(--crit)" }}>Не удалось получить данные: {error}</div>;
  if (loading) return <div style={{ padding: "10px 14px", color: "var(--muted)" }}>Загрузка…</div>;
  return null;
}
