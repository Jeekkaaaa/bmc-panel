/** Сколько символов вводим за раз: печать идёт нажатиями, длинный текст — это минуты. */
export const MAX_TEXT = 4000;

/** Пауза между нажатиями, мс: на большей скорости BMC теряет клавиши. */
export const KEY_DELAY_MS = 25;

const RETURN = 0xff0d;
const TAB = 0xff09;

export interface TypePlan {
  /** keysym на каждый вводимый символ, по порядку. */
  keysyms: number[];
  /** Символы, которые ввести нельзя (не латиница), без повторов. */
  unsupported: string[];
}

/**
 * Переводит текст в нажатия. Вводятся только символы с US-клавиатуры: на сервере, в BIOS и
 * в консоли Linux раскладка английская, кириллицу так не напечатать. Перевод строки — Enter.
 */
export function planText(text: string): TypePlan {
  const keysyms: number[] = [];
  const bad = new Set<string>();
  for (const ch of text.replace(/\r\n?/g, "\n")) {
    const c = ch.codePointAt(0) ?? 0;
    if (ch === "\n") keysyms.push(RETURN);
    else if (ch === "\t") keysyms.push(TAB);
    else if (c >= 0x20 && c <= 0x7e) keysyms.push(c); // для ASCII keysym совпадает с кодом символа
    else bad.add(ch);
  }
  return { keysyms, unsupported: [...bad] };
}

/** Сколько займёт ввод, в секундах, для подписи в окне. */
export function typeSeconds(count: number): number {
  return Math.ceil((count * KEY_DELAY_MS) / 1000);
}
