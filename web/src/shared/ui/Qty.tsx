const NUM = /(\d(?:[\d\s\u00a0\u202f,.]*\d)?)/;

/** Число с единицами, как в сводке: цифры моноширинные, слова мельче и тусклее («2 363 дня 4 ч», «49,5 °C»). */
export function Qty({ text, className }: { text: string; className?: string }) {
  const parts = text.split(NUM).filter((p) => p !== "");
  return (
    <span className={className}>
      {parts.map((p, i) => (/^\d/.test(p) ? <span key={i} className="num-tight">{p}</span> : <span key={i} className="unit" style={{ marginLeft: 0 }}>{p.replace(/\s+/g, "\u00a0")}</span>))}
    </span>
  );
}
