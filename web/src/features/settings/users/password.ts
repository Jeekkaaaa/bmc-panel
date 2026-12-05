import { t } from "../i18n";
/** Пароль IPMI v2: 1–16 байт. Рекомендуем от 8. Пустой пароль при правке — «не менять». */
export function checkPassword(pw: string, again: string, required: boolean): string | null {
  if (!pw && !again) return required ? t("Задайте пароль") : null;
  const bytes = new TextEncoder().encode(pw).length;
  if (bytes < 1 || bytes > 16) return t("Пароль: от 1 до 16 символов (латиница и цифры)");
  if (bytes !== pw.length) return t("Пароль: только символы ASCII — латиница, цифры, знаки");
  if (pw !== again) return t("Пароли не совпадают");
  return null;
}

export const PASSWORD_HINT = t("До 16 символов, лучше не короче 8");
