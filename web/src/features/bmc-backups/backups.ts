import type { BackupChange, BackupFile, BackupTask, ConfigBackupKind } from "@/shared/api/types";

export const KIND_LABEL: Record<ConfigBackupKind, string> = {
  manual: "Вручную",
  auto: "Автоматически",
  "before-restore": "Перед восстановлением",
  import: "Загружена с компьютера",
};

export const CHANGE_LABEL: Record<BackupChange["kind"], string> = {
  changed: "изменён",
  added: "новый",
  removed: "убран",
};

/** Идёт ли сейчас операция с копиями. */
export function taskRunning(t: BackupTask | null | undefined): boolean {
  return !!t && !t.finished;
}

/** Строка о ходе операции для баннера. */
export function taskText(t: BackupTask): string {
  const what = t.kind === "restore" ? "Восстановление настроек" : "Копия настроек";
  if (!t.finished) return `${what}: ${t.step}…`;
  if (t.error) return `${what} ${t.kind === "restore" ? "не удалось" : "не удалась"}: ${t.error}`;
  if (t.kind === "backup" && t.id === 0) return `Проверка прошла, новая копия не нужна: ${t.note}`;
  const done = t.kind === "restore" ? `Настройки из копии №${t.id} отправлены в BMC` : `Копия №${t.id} сохранена`;
  return t.note ? `${done}; ${t.note}` : done;
}

/** Файлы копии по разделам: раздел → число файлов, по убыванию. */
export function sectionCounts(files: BackupFile[]): { section: string; count: number }[] {
  const m = new Map<string, number>();
  for (const f of files) m.set(f.section, (m.get(f.section) ?? 0) + 1);
  return [...m.entries()].map(([section, count]) => ({ section, count })).sort((a, b) => b.count - a.count);
}

export function formatSize(n: number): string {
  if (n < 1024) return `${n} Б`;
  return `${Math.round(n / 1024)} КБ`;
}
