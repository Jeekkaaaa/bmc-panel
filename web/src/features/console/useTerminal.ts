import { useEffect, useRef, useState, type RefObject } from "react";
import { FitAddon } from "@xterm/addon-fit";
import { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";

/** Создаёт xterm в контейнере, подгоняет размер под него. */
export function useTerminal(host: RefObject<HTMLDivElement | null>) {
  const [term, setTerm] = useState<Terminal | null>(null);
  const fit = useRef<FitAddon | null>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const t = new Terminal({
      fontFamily: '"Roboto Mono", ui-monospace, monospace',
      fontSize: 14,
      cursorBlink: true,
      convertEol: false,
      scrollback: 5000,
      theme: { background: "#050606", foreground: "#bfc5c9", cursor: "#bfc5c9", selectionBackground: "#2a3440" },
    });
    const f = new FitAddon();
    t.loadAddon(f);
    t.open(el);
    f.fit();
    fit.current = f;
    const ro = new ResizeObserver(() => f.fit());
    ro.observe(el);
    setTerm(t);
    return () => { ro.disconnect(); t.dispose(); setTerm(null); };
  }, [host]);

  return term;
}
