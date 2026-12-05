import type { PowerAction } from "@/shared/api/types";
import { t } from "./i18n";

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
  /** нужно набрать имя сервера: всё, после чего системы не успевают остановиться */
  typed: boolean;
}

const PANEL_NOTE =
  t("Панель работает на этом же сервере и тоже отключится — связь пропадёт, пока сервер не включат снова.");

export const POWER_ACTIONS: PowerActionDef[] = [
  {
    key: "on", title: t("Включить"), hint: t("запустить сервер"),
    dialogTitle: t("Включить сервер?"), text: t("Сервер получит питание и начнёт загружаться. Службы поднимутся через несколько минут."),
    okLabel: t("Включить"), emergency: false, danger: false, typed: false,
  },
  {
    key: "soft", title: t("Выключить через ОС"), hint: t("ACPI, система остановит службы сама"),
    dialogTitle: t("Выключить через ОС?"), text: t("Система получит сигнал кнопки питания и остановит службы по порядку. Это займёт до пары минут."),
    okLabel: t("Выключить"), emergency: false, danger: false, typed: false,
  },
  {
    key: "reset", title: "Reset", hint: t("перезагрузка без остановки систем"),
    dialogTitle: t("Сделать Reset?"), text: t("Сервер перезагрузится сразу, без корректной остановки систем. Несохранённые данные пропадут."),
    okLabel: "Reset", emergency: true, danger: true, typed: true,
  },
  {
    key: "cycle", title: "Power cycle", hint: t("снять и вернуть питание"),
    dialogTitle: t("Сделать Power cycle?"), text: t("Питание пропадёт на несколько секунд и вернётся. Системы не успеют остановиться."),
    okLabel: t("Выполнить"), emergency: true, danger: true, typed: true,
  },
  {
    key: "off", title: t("Снять питание"), hint: t("выключить сразу"),
    dialogTitle: t("Снять питание?"), text: t("Всё равно что выдернуть шнур: системы не успеют остановиться, возможна потеря данных."),
    okLabel: t("Снять питание"), emergency: true, danger: true, typed: true,
  },
];

export const POWER_CONSEQUENCES = PANEL_NOTE;

export function actionDef(key: PowerAction): PowerActionDef {
  return POWER_ACTIONS.find((a) => a.key === key) as PowerActionDef;
}

export const POWER_DONE: Record<PowerAction, string> = {
  on: t("Команда «Включить» отправлена"),
  soft: t("Команда «Выключить через ОС» отправлена"),
  reset: t("Команда Reset отправлена"),
  cycle: t("Команда Power cycle отправлена"),
  off: t("Питание снято"),
};
