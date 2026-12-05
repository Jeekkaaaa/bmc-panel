import type { UpdateInfo } from "@/shared/api/types";
import { locale } from "@/shared/i18n";
import { t } from "./i18n";

const mb = (n: number) => (n / 1024 / 1024).toLocaleString(locale(), { maximumFractionDigits: 1 });

/** Что происходит с обновлением — одной строкой для человека. */
export function updateStatusText(u: UpdateInfo): string {
  switch (u.state) {
    case "downloading":
      return u.total > 0 ? t("Скачиваю: {done} из {total} МБ", { done: mb(u.done), total: mb(u.total) }) : t("Скачиваю: {done} МБ", { done: mb(u.done) });
    case "installing":
      return t("Проверяю новый файл и ставлю");
    case "restarting":
      return t("Панель перезапускается…");
    case "failed":
      return t("Обновление не удалось: {error}", { error: u.error });
  }
  if (u.dev) return t("Сборка для разработки: обновления не предлагаются");
  if (u.available && u.latest) return t("Доступен выпуск {version}", { version: u.latest.version });
  if (u.error) return t("Не удалось проверить: {error}", { error: u.error });
  if (!u.checked) return t("Ещё не проверялось");
  return t("Стоит последний выпуск");
}

export const updateBusy = (u: UpdateInfo | undefined) =>
  !!u && (u.state === "downloading" || u.state === "installing" || u.state === "restarting");

export function updatePercent(u: UpdateInfo): number {
  return u.total > 0 ? Math.min(100, Math.round((u.done / u.total) * 100)) : 0;
}
