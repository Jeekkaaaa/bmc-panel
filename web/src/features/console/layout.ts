/**
 * Раскладка для экрана KVM. noVNC шлёт символ, который дала раскладка рабочего компьютера:
 * с русской раскладкой «ф», а не «a». На сервере (BIOS, консоль Linux) раскладка английская,
 * кириллице там нет клавиши, и нажатие теряется — проходят только цифры. Поэтому нелатинский
 * символ заменяем символом той же физической клавиши в английской раскладке, как это сделала бы
 * обычная клавиатура, подключённая к серверу: «ф» → «a», «Ф» → «A», «ж» → «;».
 */

/** Код физической клавиши → символ английской раскладки без Shift и с Shift. */
const US: Record<string, [string, string]> = {
  Backquote: ["`", "~"],
  Digit1: ["1", "!"], Digit2: ["2", "@"], Digit3: ["3", "#"], Digit4: ["4", "$"], Digit5: ["5", "%"],
  Digit6: ["6", "^"], Digit7: ["7", "&"], Digit8: ["8", "*"], Digit9: ["9", "("], Digit0: ["0", ")"],
  Minus: ["-", "_"], Equal: ["=", "+"],
  BracketLeft: ["[", "{"], BracketRight: ["]", "}"], Backslash: ["\\", "|"], IntlBackslash: ["\\", "|"],
  Semicolon: [";", ":"], Quote: ["'", "\""],
  Comma: [",", "<"], Period: [".", ">"], Slash: ["/", "?"],
};
for (let c = 65; c <= 90; c++) {
  const ch = String.fromCharCode(c);
  US[`Key${ch}`] = [ch.toLowerCase(), ch];
}

const SHIFT_L = 0xffe1;
const SHIFT_R = 0xffe2;

/** Печатный символ не из ASCII: старые keysym (кириллица 0x6xx и т. п.) и юникодные 0x01xxxxxx. */
function nonAscii(keysym: number): boolean {
  return (keysym > 0x7e && keysym < 0xfd00) || (keysym & 0xff000000) === 0x01000000;
}

export type KeyFix = (keysym: number, code: string | null, down: boolean) => number;

/**
 * Возвращает функцию, которая правит keysym каждого нажатия. Помнит Shift и то, что отправила
 * при нажатии, чтобы отпускание ушло с тем же keysym, даже если Shift отпустили раньше.
 */
export function makeLayoutFix(): KeyFix {
  const shift = new Set<number>(); // какие Shift сейчас зажаты
  const pressed = new Map<string, number>();
  return (keysym, code, down) => {
    if (keysym === SHIFT_L || keysym === SHIFT_R) {
      if (down) shift.add(keysym);
      else shift.delete(keysym);
      return keysym;
    }
    if (!code) return keysym;
    if (!down) {
      const sent = pressed.get(code);
      if (sent === undefined) return keysym;
      pressed.delete(code);
      return sent;
    }
    const us = US[code];
    if (!us || !nonAscii(keysym)) return keysym;
    const k = (shift.size > 0 ? us[1] : us[0]).charCodeAt(0);
    pressed.set(code, k);
    return k;
  };
}
