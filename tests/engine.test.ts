import { test } from "node:test";
import assert from "node:assert/strict";
import {
  example,
  quote,
  report,
  spend,
  workloads,
  analyze,
} from "../src/engine.ts";
import { catalog, lookup, qualities, tasks } from "../src/catalog.ts";
const near = (a: number, b: number) =>
  assert.ok(Math.abs(a - b) < 1e-7, a + " vs " + b);
test("input and output list price", () =>
  assert.deepEqual(spend(example), { input: 300, output: 500, total: 800 }));
test("prefix below threshold earns nothing", () =>
  assert.equal(quote(example, lookup(example.model)).cache, 0));
test("cache blocks round down for Mistral and DeepSeek", () => {
  for (const name of ["Mistral 5 Flash", "V4 Pro · peak"]) {
    const model = lookup(name);
    const hits = (input: number) =>
      quote({ ...example, prefix: 100, batch: 0, input }, model).cache;
    near(hits(63), 0);
    assert.ok(hits(64) > 0);
    near(hits(64), hits(127));
  }
});
test("cache accounts for cold writes", () =>
  near(
    quote({ ...example, prefix: 100, batch: 0 }, lookup(example.model)).cache,
    249,
  ));
test("batch traffic cannot also earn caching", () => {
  const q = quote(
    { ...example, prefix: 100, batch: 100 },
    lookup(example.model),
  );
  near(q.batch, 400);
  near(q.cache, 0);
});
test("routing retains 70% of the original model when it wins", () => {
  const r = analyze({ ...example, model: "GLM-5.3 Flash", batch: 0 });
  assert.ok(r.levers.Routing > 0);
  near(r.cost, r.current * 0.7 + 6);
});
test("frontier forbids routing", () =>
  assert.equal(
    analyze({ ...example, quality: qualities[2] }).levers.Routing,
    0,
  ));
test("higher list price can win after discounts without inflating savings", () => {
  const r = analyze({
    ...example,
    model: "GPT-6.1 Terra",
    input: 1024,
    output: 20,
    task: "Classification / extraction",
    quality: "Must stay frontier",
    prefix: 100,
    batch: 50,
  });
  assert.equal(r.chosen.name, r.options[0].model.name);
  near(r.cost, 25.49184);
  near(r.premium, 30.688);
  assert.ok(Object.values(r.levers).every((value) => value >= 0));
  near(r.levers.Caching + r.levers.Batch, r.current - r.cost);
});
test("commitment applies to remaining cost", () => {
  const r = report([example, example]);
  near(r.current, 1600);
  near(r.commitment, r.cost * 0.2);
});
test("all combinations conserve cost without double counting", () => {
  for (const m of catalog)
    for (const quality of qualities)
      for (const task of tasks) {
        const r = analyze({
          ...example,
          model: m.name,
          quality,
          task,
          prefix: 90,
        });
        assert.equal(r.options.length, 3);
        assert.ok(
          r.options.every((o) => o.tier >= qualities.indexOf(quality) + 1),
        );
        assert.ok(r.cost >= 0 && r.cost <= r.current);
        near(
          r.current - r.cost,
          Object.values(r.levers).reduce((a, b) => a + b),
        );
        assert.ok(!r.levers.Switch || !r.levers.Routing);
      }
});
test("invalid and identifying fields are rejected", () => {
  for (const changes of [
    { requests: 0 },
    { prefix: 101 },
    { input: 1.2 },
    { email: "test@example.org" },
  ])
    assert.equal(
      workloads.safeParse([{ ...example, ...changes }]).success,
      false,
    );
});
