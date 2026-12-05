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
    key: "on", title: t("Включить"), hint: t("подать питание и загрузить сервер"),
    dialogTitle: t("Включить сервер?"), text: t("Сервер получит питание и начнёт загружаться. Службы поднимутся через несколько минут."),
    okLabel: t("Включить"), emergency: false, danger: false, typed: false,
  },
  {
    key: "soft", title: t("Выключить штатно"), hint: t("как короткое нажатие кнопки питания: система завершит работу сама"),
    dialogTitle: t("Выключить штатно?"), text: t("Как короткое нажатие кнопки питания: система остановит службы по порядку и выключится. Это займёт до пары минут."),
    okLabel: t("Выключить"), emergency: false, danger: false, typed: false,
  },
  {
    key: "reset", title: t("Перезагрузить принудительно"), hint: t("как кнопка Reset на корпусе: несохранённое пропадёт"),
    dialogTitle: t("Перезагрузить принудительно?"), text: t("Как кнопка Reset на корпусе: сервер перезагрузится сразу, система не успеет завершить работу. Несохранённые данные пропадут."),
    okLabel: t("Перезагрузить"), emergency: true, danger: true, typed: true,
  },
  {
    key: "cycle", title: t("Выключить и включить"), hint: t("питание пропадёт на несколько секунд и вернётся; помогает, если сервер завис"),
    dialogTitle: t("Выключить и включить?"), text: t("Питание пропадёт на несколько секунд и вернётся, сервер загрузится заново. Система не успеет завершить работу."),
    okLabel: t("Выключить и включить"), emergency: true, danger: true, typed: true,
  },
  {
    key: "off", title: t("Выключить принудительно"), hint: t("как долгое нажатие кнопки питания или выдернутый шнур"),
    dialogTitle: t("Выключить принудительно?"), text: t("Как выдернуть шнур: сервер выключится сразу, система не успеет завершить работу, возможна потеря данных."),
    okLabel: t("Выключить"), emergency: true, danger: true, typed: true,
  },
];

export const POWER_CONSEQUENCES = PANEL_NOTE;

export function actionDef(key: PowerAction): PowerActionDef {
  return POWER_ACTIONS.find((a) => a.key === key) as PowerActionDef;
}

export const POWER_DONE: Record<PowerAction, string> = {
  on: t("Команда «Включить» отправлена"),
  soft: t("Команда «Выключить штатно» отправлена"),
  reset: t("Команда «Перезагрузить принудительно» отправлена"),
  cycle: t("Команда «Выключить и включить» отправлена"),
  off: t("Команда «Выключить принудительно» отправлена"),
};
