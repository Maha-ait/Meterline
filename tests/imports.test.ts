import { test } from "node:test";
import assert from "node:assert/strict";
import { csvLines, quickParse } from "../src/imports.ts";
import { money } from "../src/engine.ts";
test("OpenAI aggregation uses weighted totals", () => {
  const row = {
    model: "gpt-6.2-sol",
    nummodelrequests: "3",
    inputtokens: "300",
    outputtokens: "45",
  };
  const [l] = csvLines([
    row,
    { ...row, nummodelrequests: "1", inputtokens: "20", outputtokens: "15" },
  ]);
  assert.deepEqual([l.requests, l.input, l.output], [4, 80, 15]);
});
test("Anthropic cache creation is counted only once", () => {
  const [l] = csvLines([
    {
      model: "claude-sonnet-5-5",
      requestcount: "10",
      uncachedinputtokens: "1000",
      cachereadinputtokens: "60",
      cachecreationinputtokens: "80",
      cachecreation5minputtokens: "80",
      outputtokens: "200",
    },
  ]);
  assert.equal(l.input, 114);
});
test("unknown models and invalid CSV counts are refused", () => {
  assert.throws(() => csvLines([{ model: "unknown" }]));
  assert.throws(() => csvLines([{ model: "gpt-6-luna", requests: "-1" }]));
});
test("fallback estimates are editable and marked", () => {
  const [a, b] = quickParse(
    "40k daily chats with GPT-6.2 Sol; 20 requests for code",
  );
  assert.equal(a.requests, 1200000);
  assert.ok(a.inferred.includes("requests"));
  assert.equal(b.task, "Code generation");
  assert.ok(b.inferred.includes("model"));
});
test("positive sub-cent costs are distinguishable from zero", () => {
  assert.equal(money(0.003684), "$0.003684");
  assert.equal(money(0), "$0.00");
});
