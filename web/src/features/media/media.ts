import type { MediaImage, MediaKind, MediaSlot } from "@/shared/api/types";
import { t } from "./i18n";

export const KIND_LABEL: Record<MediaKind, string> = { cd: "CD/DVD", fd: t("Дискета"), hd: t("Диск") };

/** Образы, которые можно подключить к приводу: BMC сам делит их по виду (ISO — CD, IMG — дискета/диск). */
export function imagesFor(slot: MediaSlot, images: MediaImage[]): MediaImage[] {
  return images.filter((i) => i.kind === slot.kind);
}

export function slotText(s: MediaSlot): string {
  switch (s.state) {
    case "active": return t("подключён к серверу");
    case "starting": return t("подключается…");
    case "error": return s.image ? t("не подключился ({image}), код BMC {code}", { image: s.image, code: s.code }) : t("не подключился, код BMC {code}", { code: s.code });
    default: return t("свободен");
  }
}

/** Адрес папки так, как его поймёт человек: //сервер/путь для Samba, сервер:/путь для NFS. */
export function shareAddress(type: "nfs" | "cifs", server: string, path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  return type === "cifs" ? `//${server}${p}` : `${server}:${p}`;
}
