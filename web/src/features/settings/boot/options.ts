import type { BootDevice, PowerPolicy } from "@/shared/api/types";

export const BOOT_DEVICES: Array<{ value: BootDevice; label: string; hint: string }> = [
  { value: "none", label: "Не менять", hint: "как задано в настройках BIOS" },
  { value: "disk", label: "Жёсткий диск", hint: "загрузка с первого диска" },
  { value: "pxe", label: "Сеть (PXE)", hint: "загрузка по сети" },
  { value: "cdrom", label: "CD/DVD", hint: "в том числе подключённый образ" },
  { value: "bios", label: "Настройка BIOS", hint: "войти в BIOS при следующем запуске" },
];

export const POLICIES: Array<{ value: PowerPolicy; label: string; hint: string }> = [
  { value: "always-on", label: "Включаться", hint: "после возврата питания сервер включится сам" },
  { value: "previous", label: "Восстановить как было", hint: "включится, только если работал до пропадания питания" },
  { value: "always-off", label: "Оставаться выключенным", hint: "включать придётся вручную" },
];
