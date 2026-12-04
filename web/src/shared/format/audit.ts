const ACTIONS: Record<string, string> = {
  // Коды совпадают с internal/app (вызовы p.audit).
  "power.on": "Включение сервера",
  "power.soft": "Выключение через ОС",
  "power.reset": "Reset",
  "power.cycle": "Power cycle",
  "power.off": "Снятие питания",
  "policy": "Политика питания",
  "identify": "Маяк",
  "boot": "Загрузка",
  "sel.clear": "Очистка журнала BMC",
  "bmc.reset": "Перезапуск BMC",
  "bmc.discover": "Поиск BMC в сети",
  "kvm.open": "Экран KVM включён",
  "kvm.close": "Экран KVM выключен",
  "media.upload": "Загружен образ диска",
  "bmc.backup": "Копия настроек BMC",
  "bmc.backup.import": "Копия настроек BMC: загружен файл",
  "bmc.backup.delete": "Копия настроек BMC удалена",
  "bmc.restore": "Восстановление настроек BMC",
  "media.delete": "Удалён образ диска",
  "network.lan": "Сеть BMC",
  "network.lan.confirm": "Сеть BMC: новые оставлены",
  "network.lan.revert": "Сеть BMC: возврат старых",
  "network.ntp": "NTP",
  "sensor.thresholds": "Пороги датчика",
  "sensor.hidden": "Скрытие датчика",
  "service": "Служба BMC",
  "user": "Пользователь BMC",
  "sol.open": "Открытие консоли",
};

/** Код действия → человеческий текст; неизвестный код показываем как есть. */
export function auditActionText(code: string): string {
  return ACTIONS[code] ?? code;
}
