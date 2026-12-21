import pg from "pg";
export default async function cleanup() {
  const schema = process.env.TEST_SCHEMA || "";
  if (!/^test_[0-9a-f]{32}$/.test(schema)) throw Error("Invalid test schema");
  const db = new pg.Client({
    connectionString:
      process.env.TEST_DATABASE_URL ||
      "postgres://meterline:local@127.0.0.1:5447/meterline",
  });
  await db.connect();
  try {
    await db.query("DROP SCHEMA " + schema + " CASCADE");
  } finally {
    await db.end();
  }
}
