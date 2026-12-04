const OCTET = "(25[0-5]|2[0-4]\\d|1\\d\\d|[1-9]?\\d)";
const IPV4 = new RegExp(`^${OCTET}(\\.${OCTET}){3}$`);

export function isIPv4(s: string): boolean {
  return IPV4.test(s.trim());
}

/** Маска — это подряд идущие единицы, затем нули. */
export function isNetmask(s: string): boolean {
  if (!isIPv4(s)) return false;
  const bits = s.trim().split(".").map((o) => Number(o).toString(2).padStart(8, "0")).join("");
  return /^1*0*$/.test(bits) && bits.includes("1");
}
