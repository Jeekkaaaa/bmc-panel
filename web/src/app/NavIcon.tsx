import type { NavIcon as Name } from "./navItems";

const PATHS: Record<Name, string> = {
  server: "M3 4h14v5H3zM3 11h14v5H3zM6 6.5h1M6 13.5h1",
  console: "M2.5 3.5h15v10h-15zM7 17h6M10 13.5V17",
  logs: "M5 3.5h8l3 3v10H5zM8 9h5M8 12h5",
  bmc: "M5 5h10v10H5zM8 2.5V5M12 2.5V5M8 15v2.5M12 15v2.5M2.5 8H5M2.5 12H5M15 8h2.5M15 12h2.5",
};

export function NavIcon({ name }: { name: Name }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
