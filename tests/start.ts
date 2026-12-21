import pg from "pg";
import { writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
// Use a distinct schema for the browser suite, including all quota buckets.
const db = new pg.Client({
  connectionString:
    process.env.TEST_DATABASE_URL ||
    "postgres://meterline:local@127.0.0.1:5447/meterline",
});
await db.connect();
const schema = process.env.TEST_SCHEMA;
if (!schema || !/^test_[0-9a-f]{32}$/.test(schema))
  throw Error("Invalid test schema");
await db.query("CREATE SCHEMA " + schema);
const url = new URL(
  process.env.TEST_DATABASE_URL ||
    "postgres://meterline:local@127.0.0.1:5447/meterline",
);
url.searchParams.set("options", "-c search_path=" + schema);
process.env.DATABASE_URL = url.href;
delete process.env.OPENAI_API_KEY;
delete process.env.RESEND_API_KEY;
delete process.env.OLLAMA_URL;
process.env.OPENROUTER_API_KEY = "test-only";
process.env.LOCAL_MAIL_URL = "http://mail.invalid";
// The test process never contacts a third party.
globalThis.fetch = async (url, init) => {
  const body = JSON.parse(String(init?.body));
  if (String(url) === "http://mail.invalid/api/v1/send") {
    if (body.Subject === "Sign in to Meterline")
      writeFileSync(
        join(tmpdir(), schema + ".code"),
        body.Text.match(/\d{6}/)[0],
      );
    return Response.json({ ok: true });
  }
  if (
    String(url) === "https://openrouter.ai/api/v1/chat/completions" &&
    body.max_tokens === 256
  ) {
    return Response.json({
      choices: [{ message: { content: "Test response from " + body.model } }],
    });
  }
  throw Error("Unexpected outbound request");
};
await db.end();
const bundle = "../dist/index.js";
await import(bundle);
