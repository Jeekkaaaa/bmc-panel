import type { MediaImage, MediaKind, MediaSlot } from "@/shared/api/types";

export const KIND_LABEL: Record<MediaKind, string> = { cd: "CD/DVD", fd: "Дискета", hd: "Диск" };

/** Образы, которые можно подключить к приводу: BMC сам делит их по виду (ISO — CD, IMG — дискета/диск). */
export function imagesFor(slot: MediaSlot, images: MediaImage[]): MediaImage[] {
  return images.filter((i) => i.kind === slot.kind);
}

export function slotText(s: MediaSlot): string {
  switch (s.state) {
    case "active": return "подключён к серверу";
    case "starting": return "подключается…";
    case "error": return `не подключился${s.image ? ` (${s.image})` : ""}, код BMC ${s.code}`;
    default: return "свободен";
  }
}

/** Адрес папки так, как его поймёт человек: //сервер/путь для Samba, сервер:/путь для NFS. */
export function shareAddress(type: "nfs" | "cifs", server: string, path: string): string {
  const p = path.startsWith("/") ? path : `/${path}`;
  return type === "cifs" ? `//${server}${p}` : `${server}:${p}`;
}
