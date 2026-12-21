import pg from "pg";
import { createHash } from "node:crypto";
import type { Report } from "../src/engine.ts";
export const db = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  max: 8,
  connectionTimeoutMillis: 5000,
  statement_timeout: 8000,
});
db.on("error", () => console.error("Database connection lost"));
export async function migrate() {
  await db.query(`BEGIN;
 SELECT pg_advisory_xact_lock(351270);
 CREATE TABLE IF NOT EXISTS reports (id uuid PRIMARY KEY, snapshot jsonb NOT NULL, created_at timestamptz DEFAULT now());
 CREATE TABLE IF NOT EXISTS contacts (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, report_id uuid REFERENCES reports(id) NOT NULL, email text NOT NULL, company text, role text, band text, alerts boolean NOT NULL, wants_call boolean NOT NULL, created_at timestamptz DEFAULT now(), delivered_at timestamptz);
 CREATE TABLE IF NOT EXISTS quotas (bucket text PRIMARY KEY, used int NOT NULL, expires timestamptz NOT NULL);
 CREATE INDEX IF NOT EXISTS quotas_expiry ON quotas(expires);
 CREATE TABLE IF NOT EXISTS accounts(email text PRIMARY KEY, created_at timestamptz DEFAULT now());
 CREATE TABLE IF NOT EXISTS challenges(id uuid PRIMARY KEY,email text NOT NULL,proof text NOT NULL,attempts integer NOT NULL DEFAULT 0,used boolean NOT NULL DEFAULT false,expires timestamptz NOT NULL DEFAULT now()+interval '10 minutes');
 CREATE TABLE IF NOT EXISTS sessions(token text PRIMARY KEY,email text REFERENCES accounts(email) NOT NULL,expires timestamptz NOT NULL DEFAULT now()+interval '30 days');
 CREATE TABLE IF NOT EXISTS saved(email text REFERENCES accounts(email), report_id uuid REFERENCES reports(id),alerts boolean NOT NULL,version text NOT NULL,last_savings double precision NOT NULL,created_at timestamptz DEFAULT now(),next_attempt timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(email,report_id));
 CREATE INDEX IF NOT EXISTS pending_alerts ON saved(next_attempt) WHERE alerts;
 ALTER TABLE saved ADD COLUMN IF NOT EXISTS last_rates jsonb;
 COMMIT;`);
}
export async function reserve(
  scope: string,
  identifier: string,
  limit: number,
  period = 3600,
) {
  const key =
    scope + ":" + createHash("sha256").update(identifier).digest("hex");
  const result = await db.query(
    `INSERT INTO quotas(bucket,used,expires)
 SELECT $1 || ':' || floor(extract(epoch from now())/$2::int),1,now()+$2::int * interval '1 second'
 ON CONFLICT(bucket) DO UPDATE SET used=quotas.used+1 WHERE quotas.used<$3 RETURNING used`,
    [key, period, limit],
  );
  return result.rowCount === 1;
}
export async function find(id: string): Promise<Report | undefined> {
  return (await db.query("SELECT snapshot FROM reports WHERE id=$1", [id]))
    .rows[0]?.snapshot;
}
