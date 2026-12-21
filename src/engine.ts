import { z } from "zod";
import {
  catalog,
  checked,
  lookup,
  qualities,
  tasks,
  type Model,
} from "./catalog.ts";
// Avoid probing dynamic code generation in browsers enforcing a strict script CSP.
z.config({ jitless: true });
export const lineSchema = z.strictObject({
  model: z.enum(catalog.map((m) => m.name)),
  requests: z.int().min(1).max(1_000_000_000),
  input: z.int().min(1).max(100000),
  output: z.int().min(1).max(16000),
  task: z.enum(tasks),
  quality: z.enum(qualities),
  prefix: z.int().min(0).max(100),
  batch: z.int().min(0).max(100),
});
export const workloads = z.array(lineSchema).min(1).max(10);
export type Line = z.infer<typeof lineSchema>;
export const example: Line = {
  model: "GPT-6.2 Sol",
  requests: 100000,
  input: 1500,
  output: 500,
  task: "Chat assistant",
  quality: "Balanced",
  prefix: 40,
  batch: 20,
};
export const money = (amount: number) =>
  amount > 0 && amount < 0.000001
    ? "<$0.000001"
    : amount.toLocaleString("en-US", {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: amount > 0 && amount < 0.01 ? 6 : 2,
      });
export function spend(l: Line, m = lookup(l.model)) {
  const input = (l.input * m.input * l.requests) / 1e6;
  const output = (l.output * m.output * l.requests) / 1e6;
  return { input, output, total: input + output };
}
export function quote(l: Line, m: Model, requests = l.requests) {
  const list = spend({ ...l, requests }, m).total;
  // Apply batch to a separate pool. Keep a request at full write price per ten real-time calls.
  const delayed = m.batch ? Math.floor((requests * l.batch) / 100) : 0;
  const batch = delayed ? (list * 0.5 * delayed) / requests : 0;
  const sync = requests - delayed;
  const writes = Math.ceil(sync / 10);
  const block = m.provider === "Mistral" || m.provider === "DeepSeek" ? 64 : 1;
  const prefix = block * Math.floor((l.input * l.prefix) / (100 * block));
  const cache =
    m.read !== null && prefix >= m.minimum
      ? Math.max(
          0,
          ((sync * m.input - writes * m.write - (sync - writes) * m.read) *
            prefix) /
            1e6,
        )
      : 0;
  const tier = Number(m.grades[tasks.indexOf(l.task)]);
  return { model: m, tier, list, batch, cache, cost: list - batch - cache };
}
export function analyze(l: Line) {
  const original = lookup(l.model);
  const current = quote(l, original);
  const floor = qualities.indexOf(l.quality) + 1;
  const candidates = catalog
    .filter((m) => !m.name.includes("off-peak") || l.model.includes("off-peak"))
    .map((m) => quote(l, m))
    .sort(
      (a, b) =>
        a.cost - b.cost ||
        Number(b.model === original) - Number(a.model === original),
    );
  const eligible = candidates.filter((q) => q.tier >= floor);
  // Only offer a replacement when list and effective costs don't rise.
  const best =
    eligible.find((q) => q.list <= current.list && q.cost < current.cost) ??
    current;
  const count = Math.floor(l.requests * 0.3);
  const kept = quote(l, original, l.requests - count);
  const easy = candidates
    .filter((q) => q.tier === 1)
    .map((q) => quote(l, q.model, count))
    .sort((a, b) => a.cost - b.cost)[0];
  const routeCost = kept.cost + easy.cost;
  const canRoute =
    floor === 2 &&
    current.tier >= floor &&
    count > 0 &&
    easy.list + kept.list < current.list;
  const routed = canRoute && routeCost < best.cost;
  const plan = routed ? easy : best;
  return {
    line: l,
    original,
    current: current.list,
    retained: {
      cache: current.cache,
      batch: current.batch,
      cost: current.cost,
    },
    chosen: plan.model,
    below: !routed && best.tier < floor,
    cost: routed ? routeCost : best.cost,
    options: eligible.slice(0, 3),
    alternative: canRoute ? { name: easy.model.name, cost: routeCost } : null,
    levers: {
      Switch: routed ? 0 : current.list - best.list,
      Routing: routed ? current.list - kept.list - easy.list : 0,
      Batch: plan.batch + (routed ? kept.batch : 0),
      Caching: plan.cache + (routed ? kept.cache : 0),
    },
  };
}
export function report(lines: Line[]) {
  const rows = lines.map(analyze);
  const current = rows.reduce((n, r) => n + r.current, 0);
  const cost = rows.reduce((n, r) => n + r.cost, 0);
  return {
    checked,
    rows,
    current,
    cost,
    savings: current - cost,
    commitment: cost * 0.2,
  };
}
export type Report = ReturnType<typeof report>;
