import type { PowerAction } from "@/shared/api/types";

export interface PowerActionDef {
  key: PowerAction;
  title: string;
  hint: string;
  /** окно подтверждения */
  dialogTitle: string;
  text: string;
  okLabel: string;
  emergency: boolean;
  danger: boolean;
  /** нужно набрать имя сервера */
  typed: boolean;
}

const PANEL_NOTE =
  "Панель работает на этом же сервере и тоже отключится — связь пропадёт, пока сервер не включат снова.";

export const POWER_ACTIONS: PowerActionDef[] = [
  {
    key: "on", title: "Включить", hint: "запустить сервер",
    dialogTitle: "Включить сервер?", text: "Сервер получит питание и начнёт загружаться. Службы поднимутся через несколько минут.",
    okLabel: "Включить", emergency: false, danger: false, typed: false,
  },
  {
    key: "soft", title: "Выключить через ОС", hint: "ACPI, система остановит службы сама",
    dialogTitle: "Выключить через ОС?", text: "Система получит сигнал кнопки питания и остановит службы по порядку. Это займёт до пары минут.",
    okLabel: "Выключить", emergency: false, danger: false, typed: false,
  },
  {
    key: "reset", title: "Reset", hint: "перезагрузка без остановки систем",
    dialogTitle: "Сделать Reset?", text: "Сервер перезагрузится сразу, без корректной остановки систем. Несохранённые данные пропадут.",
    okLabel: "Reset", emergency: true, danger: false, typed: false,
  },
  {
    key: "cycle", title: "Power cycle", hint: "снять и вернуть питание",
    dialogTitle: "Сделать Power cycle?", text: "Питание пропадёт на несколько секунд и вернётся. Системы не успеют остановиться.",
    okLabel: "Выполнить", emergency: true, danger: false, typed: false,
  },
  {
    key: "off", title: "Снять питание", hint: "выключить сразу",
    dialogTitle: "Снять питание?", text: "Всё равно что выдернуть шнур: системы не успеют остановиться, возможна потеря данных.",
    okLabel: "Снять питание", emergency: true, danger: true, typed: true,
  },
];

export const POWER_CONSEQUENCES = PANEL_NOTE;

export function actionDef(key: PowerAction): PowerActionDef {
  return POWER_ACTIONS.find((a) => a.key === key) as PowerActionDef;
}

export const POWER_DONE: Record<PowerAction, string> = {
  on: "Команда «Включить» отправлена",
  soft: "Команда «Выключить через ОС» отправлена",
  reset: "Команда Reset отправлена",
  cycle: "Команда Power cycle отправлена",
  off: "Питание снято",
};
