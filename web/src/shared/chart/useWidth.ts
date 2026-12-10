import { useEffect, useRef, useState } from "react";

/** Ширина элемента в пикселях: график рисуется в настоящих пикселях, без растяжения точек и подписей. */
export function useWidth<T extends HTMLElement>(fallback = 600) {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(fallback);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(([e]) => { if (e) setWidth(Math.max(80, Math.round(e.contentRect.width))); });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { ref, width };
}
