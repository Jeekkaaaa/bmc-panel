import type { UpdateInfo } from "@/shared/api/types";

const mb = (n: number) => (n / 1024 / 1024).toLocaleString("ru-RU", { maximumFractionDigits: 1 });

/** Что происходит с обновлением — одной строкой для человека. */
export function updateStatusText(u: UpdateInfo): string {
  switch (u.state) {
    case "downloading":
      return u.total > 0 ? `Скачиваю: ${mb(u.done)} из ${mb(u.total)} МБ` : `Скачиваю: ${mb(u.done)} МБ`;
    case "installing":
      return "Проверяю новый файл и ставлю";
    case "restarting":
      return "Панель перезапускается…";
    case "failed":
      return `Обновление не удалось: ${u.error}`;
  }
  if (u.dev) return "Сборка для разработки: обновления не предлагаются";
  if (u.available && u.latest) return `Доступен выпуск ${u.latest.version}`;
  if (u.error) return `Не удалось проверить: ${u.error}`;
  if (!u.checked) return "Ещё не проверялось";
  return "Стоит последний выпуск";
}

export const updateBusy = (u: UpdateInfo | undefined) =>
  !!u && (u.state === "downloading" || u.state === "installing" || u.state === "restarting");

export function updatePercent(u: UpdateInfo): number {
  return u.total > 0 ? Math.min(100, Math.round((u.done / u.total) * 100)) : 0;
}
