import type { Dimm } from "@/shared/api/types";

export const BANKS = ["A0", "A1", "B0", "B1", "C0", "C1", "D0", "D1"];

export interface SocketSlots { socket: number; slots: Array<{ bank: string; dimm: Dimm | null }> }

/** Слот "CPU1 A0" → {socket: 1, bank: "A0"}. */
export function parseSlot(slot: string): { socket: number; bank: string } | null {
  const m = /^CPU\s*(\d+)\s+([A-Z]\d+)$/i.exec(slot.trim());
  return m ? { socket: Number(m[1]), bank: (m[2] as string).toUpperCase() } : null;
}

export function groupSlots(dimms: Dimm[], sockets: number[]): SocketSlots[] {
  const known = new Set(sockets);
  for (const d of dimms) { const p = parseSlot(d.slot); if (p) known.add(p.socket); }
  return [...known].sort((a, b) => a - b).map((socket) => {
    const mine = new Map<string, Dimm>();
    for (const d of dimms) { const p = parseSlot(d.slot); if (p && p.socket === socket) mine.set(p.bank, d); }
    const banks = [...BANKS, ...[...mine.keys()].filter((b) => !BANKS.includes(b))];
    return { socket, slots: banks.map((bank) => ({ bank, dimm: mine.get(bank) ?? null })) };
  });
}
