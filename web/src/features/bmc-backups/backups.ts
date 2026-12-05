import type { BackupChange, BackupFile, BackupTask, ConfigBackupKind } from "@/shared/api/types";
import { t } from "./i18n";

export const KIND_LABEL: Record<ConfigBackupKind, string> = {
  manual: t("Вручную"),
  auto: t("Автоматически"),
  "before-restore": t("Перед восстановлением"),
  import: t("Загружена с компьютера"),
};

export const CHANGE_LABEL: Record<BackupChange["kind"], string> = {
  changed: t("изменён"),
  added: t("новый"),
  removed: t("убран"),
};

/** Идёт ли сейчас операция с копиями. */
export function taskRunning(t: BackupTask | null | undefined): boolean {
  return !!t && !t.finished;
}

/** Строка о ходе операции для баннера. */
export function taskText(task: BackupTask): string {
  const restore = task.kind === "restore";
  if (!task.finished) return restore ? t("Восстановление настроек: {step}…", { step: task.step }) : t("Копия настроек: {step}…", { step: task.step });
  if (task.error) return restore ? t("Восстановление настроек не удалось: {error}", { error: task.error }) : t("Копия настроек не удалась: {error}", { error: task.error });
  if (task.kind === "backup" && task.id === 0) return t("Проверка прошла, новая копия не нужна: {note}", { note: task.note });
  const done = restore ? t("Настройки из копии №{id} отправлены в BMC", { id: task.id }) : t("Копия №{id} сохранена", { id: task.id });
  return task.note ? `${done}; ${task.note}` : done;
}

/** Файлы копии по разделам: раздел → число файлов, по убыванию. */
export function sectionCounts(files: BackupFile[]): { section: string; count: number }[] {
  const m = new Map<string, number>();
  for (const f of files) m.set(f.section, (m.get(f.section) ?? 0) + 1);
  return [...m.entries()].map(([section, count]) => ({ section, count })).sort((a, b) => b.count - a.count);
}

export function formatSize(n: number): string {
  if (n < 1024) return t("{n} Б", { n });
  return t("{n} КБ", { n: Math.round(n / 1024) });
}
