import { createHash, randomBytes, randomInt, randomUUID } from "node:crypto";
import { Router, type Request } from "express";
import { z } from "zod";
import { db, reserve, find } from "./db.ts";
import { money, report, workloads, type Report } from "../src/engine.ts";
import { catalog } from "../src/catalog.ts";

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const env = process.env;
const origin = new URL(env.PUBLIC_URL || "http://localhost:3000");
const secure = origin.protocol === "https:";
const local =
  origin.hostname === "localhost" &&
  !secure &&
  !!env.LOCAL_MAIL_URL &&
  !env.RESEND_API_KEY;
const cookie = { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };
const sessionName = secure ? "__Host-meterline" : "meterline";
const token = (req: Request) =>
  hash(
    req.headers.cookie
      ?.split(";")
      .map((s) => s.trim())
      .find((s) => s.startsWith(sessionName + "="))
      ?.split("=")[1] || "",
  );
const version = hash(JSON.stringify(catalog));
export async function sendMail(
  email: string,
  subject: string,
  text: string,
  key = randomUUID() as string,
) {
  if (!local && (!env.RESEND_API_KEY || !env.MAIL_FROM)) return false;
  try {
    const result = await fetch(
      local
        ? env.LOCAL_MAIL_URL + "/api/v1/send"
        : "https://api.resend.com/emails",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(!local
            ? {
                Authorization: "Bearer " + env.RESEND_API_KEY,
                "Idempotency-Key": key,
              }
            : {}),
        },
        signal: AbortSignal.timeout(8000),
        body: JSON.stringify(
          local
            ? {
                From: { Email: "reports@meterline.test" },
                To: [{ Email: email }],
                Subject: subject,
                Text: text,
              }
            : { from: env.MAIL_FROM, to: [email], subject, text },
        ),
      },
    );
    return result.ok;
  } catch {
    return false;
  }
}
async function user(req: Request): Promise<string | undefined> {
  if (!req.headers.cookie) return;
  return (
    await db.query(
      "SELECT email FROM sessions WHERE token=$1 AND expires>now()",
      [token(req)],
    )
  ).rows[0]?.email;
}
export const accounts = Router();
accounts.get("/account", async (req, res) => {
  const email = await user(req);
  const reports = email
    ? (
        await db.query(
          `SELECT s.report_id AS id,s.alerts,s.created_at AS date,r.snapshot->'savings' AS savings FROM saved s JOIN reports r ON s.report_id=r.id WHERE s.email=$1 ORDER BY s.created_at DESC`,
          [email],
        )
      ).rows
    : [];
  res.json({ email: email || null, local, reports });
});
accounts.post("/login", async (req, res) => {
  const parsed = z.email().max(254).safeParse(req.body?.email);
  if (!parsed.success)
    return res.status(400).json({ error: "Check your email address." });
  const email = parsed.data.toLowerCase();
  if (
    !(await reserve("login", req.ip || "unknown", 8)) ||
    !(await reserve("login-mail", email, 4))
  )
    return res
      .status(429)
      .json({ error: "Too many codes requested. Try again in an hour." });
  const code = String(randomInt(100000, 1000000));
  const id = randomUUID();
  await db.query("INSERT INTO challenges(id,email,proof) VALUES($1,$2,$3)", [
    id,
    email,
    hash(id + code),
  ]);
  if (
    !(await sendMail(
      email,
      "Sign in to Meterline",
      "Your Meterline verification code is " +
        code +
        ". It expires in 10 minutes. Do not share it. If you did not request it, ignore this email.",
    ))
  )
    return res.status(503).json({
      error:
        "Email delivery is unavailable. Try again later or copy the report link.",
    });
  res.json({ id, local });
});
accounts.post("/verify", async (req, res) => {
  const input = z
    .strictObject({ id: z.uuid(), code: z.string().regex(/^\d{6}$/) })
    .safeParse(req.body);
  if (!input.success)
    return res
      .status(400)
      .json({ error: "Enter the six digits from the email." });
  if (!(await reserve("verify", req.ip || "unknown", 30)))
    return res.status(429).json({ error: "Too many attempts. Try later." });
  const { id, code } = input.data;
  const secret = randomBytes(32).toString("hex");
  // Consume a correct challenge exactly once, including under concurrent submissions.
  const result = await db.query(
    `WITH attempt AS (
 UPDATE challenges SET attempts=attempts+1,used=(proof=$2)
 WHERE id=$1 AND NOT used AND attempts<5 AND expires>now() RETURNING email,used
 ), account AS (
 INSERT INTO accounts(email) SELECT email FROM attempt WHERE used ON CONFLICT(email) DO UPDATE SET email=excluded.email RETURNING email)
 INSERT INTO sessions(token,email) SELECT $3,email FROM account RETURNING email`,
    [id, hash(id + code), hash(secret)],
  );
  if (!result.rowCount)
    return res
      .status(400)
      .json({ error: "Invalid or expired code. Check it or request another." });
  res
    .cookie(sessionName, secret, { ...cookie, maxAge: 30 * 86400000 })
    .json({ email: result.rows[0].email });
});
accounts.post("/logout", async (req, res) => {
  await db.query("DELETE FROM sessions WHERE token=$1", [token(req)]);
  res.clearCookie(sessionName, cookie).json({ ok: true });
});
const prefs = z.strictObject({
  id: z.uuid(),
  alerts: z.boolean(),
  company: z.string().trim().max(100).optional(),
  role: z.string().trim().max(80).optional(),
  band: z.enum(["", "Under $1k", "$1k–10k", "$10k–100k", "$100k+"]).optional(),
  call: z.boolean().optional(),
  emailCopy: z.boolean().optional(),
});
accounts.post("/save", async (req, res) => {
  const email = await user(req);
  if (!email)
    return res.status(401).json({ error: "Sign in again to save the report." });
  const input = prefs.safeParse(req.body);
  if (!input.success)
    return res.status(400).json({ error: "Check your report details." });
  const { id, alerts, company, role, band, call, emailCopy } = input.data;
  const snapshot = await find(id);
  if (!snapshot) return res.sendStatus(404);
  if (
    !(await reserve("saves", email, 40)) ||
    (emailCopy &&
      (!(await reserve("contacts", req.ip || "unknown", 5)) ||
        !(await reserve("email", email, 5, 86400))))
  )
    return res
      .status(429)
      .json({ error: "Save limit reached. Please try later." });
  await db.query(
    `INSERT INTO saved(email,report_id,alerts,version,last_savings) VALUES($1,$2,$3,$4,$5)
 ON CONFLICT(email,report_id) DO UPDATE SET alerts=excluded.alerts`,
    [email, id, alerts, "unverified", snapshot.savings],
  );
  if (!emailCopy) return res.json({ ok: true });
  const contact = await db.query(
    "INSERT INTO contacts(report_id,email,company,role,band,alerts,wants_call) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
    [id, email, company, role, band, alerts, call ?? false],
  );
  const sent = await sendMail(
    email,
    "Your Meterline cost report",
    "Your report is saved at " +
      origin.origin +
      "/r/" +
      id +
      "\nAnyone with this link can see the workload estimates. Manage alerts at " +
      origin.origin +
      "/saved",
  );
  if (sent)
    await db.query("UPDATE contacts SET delivered_at=now() WHERE id=$1", [
      contact.rows[0].id,
    ]);
  res.json({ sent, local });
});
export function recalculate(snapshot: Report) {
  const parsed = workloads.safeParse(snapshot.rows.map((r) => r.line));
  return parsed.success ? report(parsed.data) : null;
}
export async function refreshAlerts() {
  const client = await db.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT s.*,r.snapshot FROM saved s JOIN reports r ON r.id=s.report_id
 WHERE s.alerts AND s.version<>$1 AND s.next_attempt<=now() ORDER BY s.next_attempt LIMIT 1 FOR UPDATE OF s SKIP LOCKED`,
      [version],
    );
    const row = result.rows[0];
    if (row) {
      const next = recalculate(row.snapshot);
      let success = true;
      if (next && money(next.savings) !== money(row.last_savings)) {
        const message =
          "Your estimated monthly savings changed from " +
          money(row.last_savings) +
          " to " +
          money(next.savings) +
          ".\nOriginal report: " +
          origin.origin +
          "/r/" +
          row.report_id +
          "\nChoose Edit workloads to calculate a new snapshot.\nManage or stop alerts: " +
          origin.origin +
          "/saved";
        success = await sendMail(
          row.email,
          "Meterline pricing update",
          message,
          hash(row.email + row.report_id + version),
        );
      }
      if (success)
        await client.query(
          "UPDATE saved SET version=$1,last_savings=$2 WHERE email=$3 AND report_id=$4",
          [
            version,
            next?.savings ?? row.last_savings,
            row.email,
            row.report_id,
          ],
        );
      else
        await client.query(
          "UPDATE saved SET next_attempt=now()+interval '1 hour' WHERE email=$1 AND report_id=$2",
          [row.email, row.report_id],
        );
    }
    await client.query("COMMIT");
    return !!row;
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}
export async function checkAlerts() {
  await db.query(
    "DELETE FROM challenges WHERE expires<now(); DELETE FROM sessions WHERE expires<now()",
  );
  for (let i = 0; i < 100; i++) if (!(await refreshAlerts())) break;
}
