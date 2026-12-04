/**
 * Префикс, под которым открыта панель (например, /absproxy/8095 за прокси редактора).
 * Сервер пишет его в <base href> страницы; без тега — корень сайта.
 */
export function basePath(doc: Pick<Document, "querySelector"> | undefined = globalThis.document): string {
  const href = doc?.querySelector("base")?.getAttribute("href") ?? "/";
  return href.replace(/\/+$/, "");
}

/** Адрес API с учётом префикса: apiUrl("/api/state") → "/absproxy/8095/api/state". */
export function apiUrl(path: string): string {
  return basePath() + path;
}
