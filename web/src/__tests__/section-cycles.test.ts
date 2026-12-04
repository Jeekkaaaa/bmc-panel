// Зависимости идут в одну сторону: ни файлы, ни разделы (features/<имя>, shared/<имя>, platform/<имя>)
// не импортируют друг друга по кругу, а слои не смотрят вверх: shared < platform < features < app.
// `import type` не считается: типы не создают зависимостей при выполнении.

import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const ROOT = path.resolve(__dirname, "..");
const DIRS = ["app", "features", "shared", "platform"];
const SECTIONED = new Set(["features", "shared", "platform"]);
const LAYER_RANK: Record<string, number> = { shared: 0, platform: 1, features: 2, app: 3 };
const IMPORT = /^\s*(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?['"]([^'"]+)['"]/gm;

function sources(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "__tests__" ? [] : sources(full);
    return /\.tsx?$/.test(entry.name) && !/\.(test|d)\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

function buildGraph(): Map<string, Set<string>> {
  const files = DIRS.flatMap((dir) => sources(path.join(ROOT, dir)));
  const known = new Set(files);
  const resolve = (from: string, spec: string): string | null => {
    const base = spec.startsWith("@/") ? path.join(ROOT, spec.slice(2)) : spec.startsWith(".") ? path.resolve(path.dirname(from), spec) : null;
    if (!base) return null;
    return [base, `${base}.ts`, `${base}.tsx`, path.join(base, "index.ts"), path.join(base, "index.tsx")].find((c) => known.has(c)) ?? null;
  };
  const graph = new Map<string, Set<string>>();
  for (const file of files) {
    const deps = new Set<string>();
    for (const match of fs.readFileSync(file, "utf8").matchAll(IMPORT)) {
      const target = resolve(file, match[1] ?? "");
      if (target && target !== file) deps.add(target);
    }
    graph.set(file, deps);
  }
  return graph;
}

/** Группы вершин, из которых можно вернуться в себя (алгоритм Тарьяна, без рекурсии). */
function cycles(graph: Map<string, Set<string>>): string[][] {
  const index = new Map<string, number>();
  const low = new Map<string, number>();
  const stack: string[] = [];
  const onStack = new Set<string>();
  const found: string[][] = [];
  let counter = 0;
  const enter = (node: string, work: Array<[string, Iterator<string>]>) => {
    index.set(node, counter); low.set(node, counter); counter += 1; stack.push(node); onStack.add(node);
    work.push([node, (graph.get(node) ?? new Set<string>()).values()]);
  };
  for (const start of graph.keys()) {
    if (index.has(start)) continue;
    const work: Array<[string, Iterator<string>]> = [];
    enter(start, work);
    while (work.length > 0) {
      const [node, iterator] = work[work.length - 1] as [string, Iterator<string>];
      const step = iterator.next();
      if (!step.done) {
        const next = step.value;
        if (!index.has(next)) enter(next, work);
        else if (onStack.has(next)) low.set(node, Math.min(low.get(node) ?? 0, index.get(next) ?? 0));
        continue;
      }
      work.pop();
      const parent = work[work.length - 1]?.[0];
      if (parent) low.set(parent, Math.min(low.get(parent) ?? 0, low.get(node) ?? 0));
      if (low.get(node) === index.get(node)) {
        const group: string[] = [];
        for (;;) {
          const top = stack.pop() as string;
          onStack.delete(top); group.push(top);
          if (top === node) break;
        }
        if (group.length > 1) found.push(group.sort());
      }
    }
  }
  return found;
}

function section(file: string): string {
  const parts = path.relative(ROOT, file).split(path.sep);
  return SECTIONED.has(parts[0] ?? "") ? `${parts[0]}/${parts[1]}` : (parts[0] ?? "");
}

const layer = (file: string) => path.relative(ROOT, file).split(path.sep)[0] ?? "";

describe("зависимости без кругов", () => {
  const files = buildGraph();

  it("граф собран по всему интерфейсу", () => {
    expect(files.size).toBeGreaterThan(80);
  });

  it("файлы не импортируют друг друга по кругу", () => {
    expect(cycles(files).map((group) => group.map((file) => path.relative(ROOT, file)))).toEqual([]);
  });

  it("разделы не импортируют друг друга по кругу", () => {
    const sections = new Map<string, Set<string>>();
    for (const [file, deps] of files) {
      const from = section(file);
      const bucket = sections.get(from) ?? new Set<string>();
      for (const dep of deps) if (section(dep) !== from) bucket.add(section(dep));
      sections.set(from, bucket);
    }
    expect(cycles(sections)).toEqual([]);
  });

  it("слои не смотрят вверх: shared < platform < features < app", () => {
    const bad: string[] = [];
    for (const [file, deps] of files) {
      for (const dep of deps) {
        if ((LAYER_RANK[layer(dep)] ?? 0) > (LAYER_RANK[layer(file)] ?? 0)) {
          bad.push(`${path.relative(ROOT, file)} → ${path.relative(ROOT, dep)}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});
