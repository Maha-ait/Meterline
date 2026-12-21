import { test } from "node:test";
import assert from "node:assert/strict";
import {
  decode,
  description,
  format,
  instructions,
  normalizeFacts,
} from "../server/intake.ts";
import { example } from "../src/engine.ts";
const response = (text: string) => ({
  status: "completed",
  output: [{ type: "message", content: [{ type: "output_text", text }] }],
});
const valid = { ...example, inferred: ["input"] };
test("local facts keep token counts together and flag ambiguous nightly volume", () => {
  const facts = {
    task: "Chat assistant",
    requests: 40000,
    input: null,
    output: null,
  };
  const sample =
    "A support bot with 40k chats a month and a nightly job that tags 200k tickets.";
  const [chat, tags] = normalizeFacts(
    {
      lines: [
        facts,
        { ...facts, task: "Classification / extraction", requests: 200000 },
      ],
    },
    sample,
  ).lines;
  assert.equal(chat.requests, 40000);
  assert.equal(tags.requests, 200000);
  assert.ok(tags.inferred.includes("requests"));
  assert.ok(chat.inferred.includes("input"));
  const input =
    "GPT-6.2 Sol for 40,000 monthly support chats, 1300 input tokens and 250 output tokens per request.";
  const [line] = normalizeFacts({ lines: [facts] }, input).lines;
  assert.deepEqual(
    [line.requests, line.input, line.output],
    [40000, 1300, 250],
  );
  assert.throws(() => normalizeFacts({ lines: [facts, facts, facts] }, input));
});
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
