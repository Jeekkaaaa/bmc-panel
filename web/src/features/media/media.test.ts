import { describe, expect, it } from "vitest";
import type { MediaSlot } from "@/shared/api/types";
import { imagesFor, shareAddress, slotText } from "./media";

const slot: MediaSlot = { kind: "cd", index: 0, image: "", state: "idle", code: 0 };

describe("media", () => {
  it("образы по виду привода", () => {
    const imgs = [{ index: 0, name: "a.iso", kind: "cd" as const }, { index: 0, name: "b.img", kind: "fd" as const }];
    expect(imagesFor(slot, imgs).map((i) => i.name)).toEqual(["a.iso"]);
  });
  it("состояние привода", () => {
    expect(slotText(slot)).toBe("свободен");
    expect(slotText({ ...slot, state: "active", image: "a.iso" })).toBe("подключён к серверу");
    expect(slotText({ ...slot, state: "error", code: 5 })).toBe("не подключился, код BMC 5");
  });
  it("адрес папки", () => {
    expect(shareAddress("cifs", "198.51.100.10", "media")).toBe("//198.51.100.10/media");
    expect(shareAddress("nfs", "192.0.2.5", "/srv/iso")).toBe("192.0.2.5:/srv/iso");
  });
});
