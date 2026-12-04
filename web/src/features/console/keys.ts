/** Клавиша для отправки в noVNC: X11 keysym и код физической клавиши. */
export interface Key {
  keysym: number;
  code: string;
}

const K = {
  ctrl: { keysym: 0xffe3, code: "ControlLeft" },
  shift: { keysym: 0xffe1, code: "ShiftLeft" },
  alt: { keysym: 0xffe9, code: "AltLeft" },
  win: { keysym: 0xffeb, code: "MetaLeft" },
  del: { keysym: 0xffff, code: "Delete" },
  esc: { keysym: 0xff1b, code: "Escape" },
  tab: { keysym: 0xff09, code: "Tab" },
  print: { keysym: 0xff61, code: "PrintScreen" },
} satisfies Record<string, Key>;

/** F1…F12. */
export function fn(n: number): Key {
  return { keysym: 0xffbe + n - 1, code: `F${n}` };
}

export interface Combo {
  id: string;
  label: string;
  hint: string;
  keys: Key[];
}

export interface ComboGroup {
  title: string;
  combos: Combo[];
}

/** Сочетания, которые браузер или ОС рабочего компьютера перехватывают сами, поэтому их шлём кнопкой. */
export const COMBO_GROUPS: ComboGroup[] = [
  {
    title: "ЗАГРУЗКА СЕРВЕРА",
    combos: [
      { id: "del", label: "Del", hint: "настройки BIOS при старте", keys: [K.del] },
      { id: "f2", label: "F2", hint: "настройки BIOS на части прошивок", keys: [fn(2)] },
      { id: "f11", label: "F11", hint: "меню выбора загрузки", keys: [fn(11)] },
      { id: "f12", label: "F12", hint: "загрузка по сети (PXE)", keys: [fn(12)] },
      { id: "esc", label: "Esc", hint: "назад в меню BIOS", keys: [K.esc] },
    ],
  },
  {
    title: "КОНСОЛЬ LINUX",
    combos: [1, 2, 3, 7].map((n) => ({
      id: `vt${n}`,
      label: `Ctrl+Alt+F${n}`,
      hint: n === 7 ? "графический сеанс, если он есть" : `текстовый терминал ${n}`,
      keys: [K.ctrl, K.alt, fn(n)],
    })),
  },
  {
    title: "WINDOWS",
    combos: [
      { id: "alttab", label: "Alt+Tab", hint: "переключить окно", keys: [K.alt, K.tab] },
      { id: "altf4", label: "Alt+F4", hint: "закрыть окно", keys: [K.alt, fn(4)] },
      { id: "win", label: "Win", hint: "меню «Пуск»", keys: [K.win] },
      { id: "taskmgr", label: "Ctrl+Shift+Esc", hint: "диспетчер задач", keys: [K.ctrl, K.shift, K.esc] },
      { id: "print", label: "PrtSc", hint: "снимок экрана на сервере", keys: [K.print] },
    ],
  },
];

/** Порядок событий для сочетания: нажать по порядку, отпустить в обратном. */
export function comboEvents(keys: Key[]): { key: Key; down: boolean }[] {
  return [...keys.map((key) => ({ key, down: true })), ...[...keys].reverse().map((key) => ({ key, down: false }))];
}

/** Имя файла снимка: rd450x-2026-12-04-180501.png (местное время). */
export function snapshotName(prefix: string, d: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${prefix}-${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}${p(d.getSeconds())}.png`;
}
