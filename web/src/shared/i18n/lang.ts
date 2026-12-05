// Язык интерфейса. Выбор хранится в браузере; без выбора — язык браузера.
// Смена языка перезагружает страницу: так подписи, собранные при загрузке модулей, тоже меняются.

export type Lang = "ru" | "en";

const KEY = "bmc-panel.lang";

function detect(): Lang {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "ru" || saved === "en") return saved;
  } catch {
    /* хранилище недоступно */
  }
  const nav = typeof navigator === "undefined" ? "ru" : navigator.language || "ru";
  return nav.toLowerCase().startsWith("ru") ? "ru" : "en";
}

let current: Lang = typeof window === "undefined" ? "ru" : detect();
/** Сервер отвечает на выбранном языке: fetch шлёт заголовок, ссылки и веб-сокеты — эту cookie. */
function remember(lang: Lang): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang;
  document.cookie = `panel_lang=${lang}; path=/; max-age=31536000; SameSite=Lax`;
}
remember(current);

export const getLang = (): Lang => current;

/** Для Intl: числа, даты. */
export const locale = (): string => (current === "en" ? "en-US" : "ru-RU");

export function setLang(lang: Lang): void {
  try {
    localStorage.setItem(KEY, lang);
  } catch {
    /* хранилище недоступно */
  }
  if (lang === current) return;
  current = lang;
  remember(lang);
  window.location.reload();
}

/** Только для тестов. */
export function setLangForTest(lang: Lang): void {
  current = lang;
}
