import { test } from "node:test";
import assert from "node:assert/strict";
import { decode, description, format, instructions } from "../server/intake.ts";
import { example } from "../src/engine.ts";
const response = (text: string) => ({
  status: "completed",
  output: [{ type: "message", content: [{ type: "output_text", text }] }],
});
const valid = { ...example, inferred: ["input"] };
test("structured values retain inferred markers", () =>
  assert.deepEqual(decode(response(JSON.stringify({ lines: [valid] }))).lines, [
    valid,
  ]));
test("malformed and incomplete responses fail closed", () => {
  assert.throws(() => decode(response("bad")));
  assert.throws(() => decode({ ...response("{}"), status: "incomplete" }));
});
test("invalid model, markers, counts or extra properties fail", () => {
  for (const changes of [
    { model: "other" },
    { inferred: ["price"] },
    { requests: -1 },
    { email: "me" },
  ])
    assert.throws(() =>
      decode(response(JSON.stringify({ lines: [{ ...valid, ...changes }] }))),
    );
});
test("prompt and schema leave room in the intake budget", () => {
  assert.ok(Buffer.byteLength(JSON.stringify({ format, instructions })) < 8000);
  assert.equal(
    description.safeParse({ text: "x".repeat(2001) }).success,
    false,
  );
});
