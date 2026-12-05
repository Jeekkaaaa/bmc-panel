import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import RFB from "@novnc/novnc";
import { apiUrl } from "@/shared/config/base";
import { comboEvents, type Key } from "./keys";
import { t } from "./i18n";
import { KEY_DELAY_MS } from "./text";
import { makeLayoutFix } from "./layout";

export type VncPhase = "idle" | "connecting" | "open";

function vncUrl(): string {
  const loc = window.location;
  return `${loc.protocol === "https:" ? "wss" : "ws"}://${loc.host}${apiUrl("/api/kvm/vnc")}`;
}

type KeyEventFn = (keysym: number, code: string | null, down: boolean, ...rest: unknown[]) => void;

/**
 * Встраивает правку раскладки (layout.ts) между клавиатурой noVNC и отправкой на сервер.
 * У RFB для этого нет открытого API, поэтому подменяем обработчик его внутренней клавиатуры
 * (`_keyboard.onkeyevent`, noVNC 1.x). Если устройство noVNC поменяется, ввод просто идёт без правки.
 */
function fixLayout(r: RFB) {
  const kb = (r as unknown as { _keyboard?: { onkeyevent?: KeyEventFn } })._keyboard;
  const orig = kb?.onkeyevent;
  if (!kb || typeof orig !== "function") return;
  const fix = makeLayoutFix();
  kb.onkeyevent = (keysym, code, down, ...rest) => orig(fix(keysym, code, down), code, down, ...rest);
}

/** Подключение noVNC к экрану панели. Экран рисуется в host. */
export function useVnc(host: RefObject<HTMLDivElement | null>) {
  const rfb = useRef<RFB | null>(null);
  const [phase, setPhase] = useState<VncPhase>("idle");
  const [message, setMessage] = useState<string | null>(null);

  const disconnect = useCallback(() => {
    rfb.current?.disconnect();
    rfb.current = null;
    setPhase("idle");
  }, []);

  const connect = useCallback(() => {
    if (!host.current || rfb.current) return;
    setMessage(null);
    setPhase("connecting");
    const r = new RFB(host.current, vncUrl(), { shared: true });
    r.scaleViewport = true;
    r.resizeSession = false;
    r.background = "#000";
    fixLayout(r);
    r.addEventListener("connect", () => { setPhase("open"); r.focus(); });
    r.addEventListener("disconnect", (e) => {
      rfb.current = null;
      setPhase("idle");
      setMessage(e.detail.clean ? t("Экран отключён") : t("Связь с экраном оборвалась"));
    });
    rfb.current = r;
  }, [host]);

  const sendCtrlAltDel = useCallback(() => rfb.current?.sendCtrlAltDel(), []);
  /** Сочетание клавиш: нажать по порядку, отпустить в обратном. */
  const sendKeys = useCallback((keys: Key[]) => {
    const r = rfb.current;
    if (!r) return;
    for (const e of comboEvents(keys)) r.sendKey(e.key.keysym, e.key.code, e.down);
    r.focus();
  }, []);

  /**
   * Печатает keysym по одному с паузой. Останавливается по signal или если экран отключился.
   * Возвращает, сколько нажатий ушло.
   */
  const typeKeysyms = useCallback(async (keysyms: number[], onProgress: (done: number) => void, signal: AbortSignal) => {
    let done = 0;
    for (const k of keysyms) {
      const r = rfb.current;
      if (!r || signal.aborted) break;
      r.sendKey(k, null);
      done++;
      onProgress(done);
      await new Promise((res) => setTimeout(res, KEY_DELAY_MS));
    }
    rfb.current?.focus();
    return done;
  }, []);

  /** Снимок того, что сейчас на экране, PNG. null — экран не подключён. */
  const snapshot = useCallback(
    () =>
      new Promise<Blob | null>((resolve) => {
        const canvas = host.current?.querySelector("canvas");
        if (!rfb.current || !canvas) return resolve(null);
        canvas.toBlob((b) => resolve(b), "image/png");
      }),
    [host],
  );

  const setScale = useCallback((fit: boolean) => { if (rfb.current) rfb.current.scaleViewport = fit; }, []);

  useEffect(() => () => rfb.current?.disconnect(), []);

  return { phase, message, connect, disconnect, sendCtrlAltDel, sendKeys, typeKeysyms, snapshot, setScale };
}
