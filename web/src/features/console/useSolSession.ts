import { useCallback, useEffect, useRef, useState } from "react";
import type { Terminal } from "@xterm/xterm";
import { basePath } from "@/shared/config/base";
import { t } from "./i18n";

export type SolPhase = "idle" | "connecting" | "open";

export function solUrl(loc: Pick<Location, "protocol" | "host"> = window.location, base = basePath()): string {
  return `${loc.protocol === "https:" ? "wss" : "ws"}://${loc.host}${base}/api/sol`;
}

export function closeMessage(code: number): string {
  if (code === 4409) return t("Консоль уже открыта в другой вкладке. Закройте её или отключитесь там и подключитесь снова.");
  if (code === 1000) return t("Отключено");
  return t("Соединение закрыто (код {code}). Проверьте связь с BMC и подключитесь снова.", { code });
}

/** WebSocket /api/sol ⇄ терминал xterm. Один сеанс на панель. */
export function useSolSession(term: Terminal | null) {
  const [phase, setPhase] = useState<SolPhase>("idle");
  const [message, setMessage] = useState<string | null>(null);
  const ws = useRef<WebSocket | null>(null);

  const disconnect = useCallback(() => {
    ws.current?.close(1000);
  }, []);

  const connect = useCallback(() => {
    if (!term || ws.current) return;
    setMessage(null);
    setPhase("connecting");
    const sock = new WebSocket(solUrl());
    sock.binaryType = "arraybuffer";
    ws.current = sock;
    sock.onopen = () => setPhase("open");
    sock.onmessage = (e: MessageEvent<ArrayBuffer | string>) => {
      term.write(typeof e.data === "string" ? e.data : new Uint8Array(e.data));
    };
    sock.onclose = (e) => {
      ws.current = null;
      setPhase("idle");
      setMessage(closeMessage(e.code));
    };
    sock.onerror = () => setMessage(t("Не удалось подключиться к консоли"));
  }, [term]);

  const send = useCallback((data: string) => {
    if (ws.current?.readyState === WebSocket.OPEN) ws.current.send(data);
  }, []);

  /** Break по эскейпу ipmitool: перевод строки, затем ~B. */
  const sendBreak = useCallback(() => {
    send("\r");
    send("~B");
  }, [send]);

  useEffect(() => {
    if (!term) return;
    const sub = term.onData(send);
    return () => sub.dispose();
  }, [term, send]);

  useEffect(() => () => ws.current?.close(1000), []);

  return { phase, message, connect, disconnect, sendBreak };
}
