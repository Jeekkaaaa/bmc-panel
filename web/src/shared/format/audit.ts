import { t } from "./i18n";

const ACTIONS: Record<string, string> = {
  // Коды совпадают с internal/app (вызовы p.audit).
  "power.on": t("Включение сервера"),
  "power.soft": t("Штатное выключение"),
  "power.reset": t("Принудительная перезагрузка"),
  "power.cycle": t("Выключение и включение"),
  "power.off": t("Принудительное выключение"),
  "policy": t("Политика питания"),
  "identify": t("Маяк"),
  "boot": t("Загрузка"),
  "sel.clear": t("Очистка журнала BMC"),
  "bmc.reset": t("Перезапуск BMC"),
  "bmc.discover": t("Поиск BMC в сети"),
  "kvm.open": t("Экран KVM включён"),
  "kvm.close": t("Экран KVM выключен"),
  "media.upload": t("Загружен образ диска"),
  "bmc.backup": t("Копия настроек BMC"),
  "bmc.backup.import": t("Копия настроек BMC: загружен файл"),
  "bmc.backup.delete": t("Копия настроек BMC удалена"),
  "bmc.restore": t("Восстановление настроек BMC"),
  "media.delete": t("Удалён образ диска"),
  "network.lan": t("Сеть BMC"),
  "network.lan.confirm": t("Сеть BMC: новые оставлены"),
  "network.lan.revert": t("Сеть BMC: возврат старых"),
  "network.ntp": "NTP",
  "sensor.thresholds": t("Пороги датчика"),
  "sensor.hidden": t("Скрытие датчика"),
  "service": t("Служба BMC"),
  "user": t("Пользователь BMC"),
  "sol.open": t("Открытие консоли"),
};

/** Код действия → человеческий текст; неизвестный код показываем как есть. */
export function auditActionText(code: string): string {
  return ACTIONS[code] ?? code;
}
