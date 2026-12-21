import pg from "pg";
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
await db.end();
const bundle = "../dist/index.js";
await import(bundle);
