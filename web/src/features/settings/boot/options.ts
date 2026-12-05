import { t } from "../i18n";
import type { BootDevice, PowerPolicy } from "@/shared/api/types";

export const BOOT_DEVICES: Array<{ value: BootDevice; label: string; hint: string }> = [
  { value: "none", label: t("Не менять"), hint: t("как задано в настройках BIOS") },
  { value: "disk", label: t("Жёсткий диск"), hint: t("загрузка с первого диска") },
  { value: "pxe", label: t("Сеть (PXE)"), hint: t("загрузка по сети") },
  { value: "cdrom", label: t("CD/DVD"), hint: t("в том числе подключённый образ") },
  { value: "bios", label: t("Настройка BIOS"), hint: t("войти в BIOS при следующем запуске") },
];

export const POLICIES: Array<{ value: PowerPolicy; label: string; hint: string }> = [
  { value: "always-on", label: t("Включаться"), hint: t("после возврата питания сервер включится сам") },
  { value: "previous", label: t("Восстановить как было"), hint: t("включится, только если работал до пропадания питания") },
  { value: "always-off", label: t("Оставаться выключенным"), hint: t("включать придётся вручную") },
];
