// Перевод полный: русский текст в коде стоит только внутри t("…") или pluralForm(…),
// и у каждого такого ключа есть английский перевод в i18n.ts того раздела, откуда взят t.
// Строку, которая должна остаться русской (например, текст, который приходит от BMC и сравнивается),
// пометьте комментарием `i18n-ignore` в той же строке.

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "..");
const CYR = /[А-Яа-яЁё]/;
const STR = String.raw`"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'|\x60([^\x60$]*)\x60`;
const T_CALL = new RegExp(String.raw`\bt\(\s*(?:${STR})`, "g");
const PLURAL = new RegExp(String.raw`\bpluralForm\(\s*[^,()]+(?:\([^()]*\))?\s*,\s*(?:${STR})\s*,\s*(?:${STR})\s*,\s*(?:${STR})\s*\)`, "g");
const T_IMPORT = /import\s*\{[^}]*\bt\b[^}]*\}\s*from\s*["']([^"']+)["']/;
const DICT_KEY = /^\s*"((?:[^"\\]|\\.)*)"\s*:/gm;

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" || full === path.join(ROOT, "shared", "i18n") ? [] : sources(full);
    return /\.tsx?$/.test(e.name) && !/\.(test|d)\.tsx?$/.test(e.name) && e.name !== "i18n.ts" ? [full] : [];
  });
}

const unq = (m: RegExpMatchArray, from: number) => {
  const raw = m[from] ?? m[from + 1] ?? m[from + 2] ?? "";
  return raw.replace(/\\(["'\\])/g, "$1").replace(/\\n/g, "\n");
};

const dicts = new Map<string, Set<string>>();
function dictKeys(file: string): Set<string> {
  let keys = dicts.get(file);
  if (!keys) {
    const text = fs.readFileSync(file, "utf8");
    keys = new Set([...text.matchAll(DICT_KEY)].map((m) => JSON.parse(`"${m[1]}"`) as string));
    dicts.set(file, keys);
  }
  return keys;
}

function resolveDict(from: string, spec: string): string | null {
  const base = spec.startsWith("@/") ? path.join(ROOT, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
  if (!base) return null;
  return [`${base}.ts`, path.join(base, "i18n.ts")].find((c) => fs.existsSync(c) && c.endsWith("i18n.ts")) ?? null;
}

function stripComments(text: string): string {
  return text
    .replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "))
    .split("\n")
    .map((line) => (line.includes("i18n-ignore") ? "" : line.replace(/(^|\s)\/\/.*$/, "$1")))
    .join("\n");
}

describe("перевод интерфейса", () => {
  const problems: string[] = [];
  for (const file of sources(ROOT)) {
    const rel = path.relative(ROOT, file);
    const text = stripComments(fs.readFileSync(file, "utf8"));
    const used: string[] = [];
    let rest = text.replace(PLURAL, (...args) => {
      const m = args.slice(0, -2) as unknown as RegExpMatchArray;
      used.push(unq(m, 1), unq(m, 7));
      return "";
    });
    rest = rest.replace(T_CALL, (...args) => {
      const m = args.slice(0, -2) as unknown as RegExpMatchArray;
      used.push(unq(m, 1));
      return "t(";
    });
    rest.split("\n").forEach((line, i) => {
      if (CYR.test(line)) problems.push(`${rel}:${i + 1}: русский текст без t(): ${line.trim().slice(0, 100)}`);
    });
    const keys = used.filter((k) => CYR.test(k));
    if (keys.length === 0) continue;
    const spec = T_IMPORT.exec(text)?.[1];
    const dict = spec ? resolveDict(file, spec) : null;
    if (!dict) {
      problems.push(`${rel}: t() без импорта из i18n.ts раздела`);
      continue;
    }
    const have = dictKeys(dict);
    for (const k of keys) if (!have.has(k)) problems.push(`${rel}: нет перевода в ${path.relative(ROOT, dict)}: ${JSON.stringify(k)}`);
  }

  it("весь русский текст переведён", () => {
    if (problems.length) console.error(`Без перевода (${problems.length}):\n${problems.join("\n")}`);
    expect(problems.join("\n")).toBe("");
  });
});
