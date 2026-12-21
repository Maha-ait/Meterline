import express, {
  type RequestHandler,
  type ErrorRequestHandler,
} from "express";
import helmet from "helmet";
import { readFileSync, existsSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { Resvg } from "@resvg/resvg-js";
import { z } from "zod";
import { db, find, migrate, reserve } from "./db.ts";
import { description, extract } from "./intake.ts";
import { workloads, report, money } from "../src/engine.ts";

const env = process.env;
const port = z.coerce
  .number()
  .int()
  .positive()
  .parse(env.PORT || 3000);
if (env.NODE_ENV === "production" && !env.PUBLIC_URL)
  throw Error("Set PUBLIC_URL");
const origin = new URL(env.PUBLIC_URL || "http://localhost:" + port);
if (
  !env.DATABASE_URL ||
  (env.NODE_ENV === "production" &&
    origin.protocol !== "https:" &&
    origin.hostname !== "localhost")
)
  throw Error("Set DATABASE_URL and a secure PUBLIC_URL");
const url = origin.origin;
const booking = env.BOOKING_URL
  ? z.url({ protocol: /^https$/ }).parse(env.BOOKING_URL)
  : null;
const app = express();
app.set(
  "trust proxy",
  z.coerce
    .number()
    .int()
    .min(0)
    .max(5)
    .parse(env.TRUST_PROXY_HOPS || 0),
);
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        upgradeInsecureRequests: origin.protocol === "https:" ? [] : null,
      },
    },
    strictTransportSecurity: origin.protocol === "https:" ? undefined : false,
  }),
);
app.use(
  "/api",
  express.json({ limit: "16kb", inflate: false }),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method === "POST" &&
      (!req.is("application/json") ||
        req.get("sec-fetch-site") === "cross-site")
    )
      return res.sendStatus(403);
    next();
  },
);
const throttle =
  (scope: string, limit: number): RequestHandler =>
  async (req, res, next) => {
    if (!(await reserve(scope, req.ip || "unknown", limit)))
      return res
        .status(429)
        .json({ error: "Hourly limit reached. Try again later." });
    next();
  };
app.get("/healthz", async (_req, res) => {
  await db.query("SELECT 1");
  res.json({ ready: true });
});
app.post("/api/intake", throttle("ai", 8), async (req, res) => {
  const input = description.safeParse(req.body);
  if (!input.success)
    return res.status(400).json({ error: "Use 10 to 2,000 characters." });
  const key = env.OPENAI_API_KEY;
  if (!key) return res.status(503).json({ error: "AI intake is offline." });
  if (!(await reserve("budget", "global", 400, 86400)))
    return res.status(429).json({ error: "Today’s AI budget has been used." });
  try {
    res.json(await extract(input.data.text, key));
  } catch {
    res.status(502).json({ error: "AI could not read this workload." });
  }
});
app.post("/api/reports", throttle("reports", 60), async (req, res) => {
  const parsed = workloads.safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({ error: "Check workload values and try again." });
  const id = randomUUID();
  const snapshot = report(parsed.data);
  await db.query("INSERT INTO reports(id,snapshot) VALUES($1,$2)", [
    id,
    snapshot,
  ]);
  res.status(201).json({ id, snapshot, booking });
});
app.get("/api/reports/:id", async (req, res) => {
  const data = z.uuid().safeParse(req.params.id);
  const snapshot = data.success ? await find(data.data) : null;
  if (!snapshot)
    return res.status(404).json({ error: "This report does not exist." });
  res.json({ id: data.data, snapshot, booking });
});
const lead = z.strictObject({
  id: z.uuid(),
  email: z.email().max(254),
  company: z.string().trim().max(100),
  role: z.string().trim().max(80),
  band: z.enum(["", "Under $1k", "$1k–10k", "$10k–100k", "$100k+"]),
  alerts: z.boolean(),
  call: z.boolean(),
});
app.post("/api/contacts", throttle("contacts", 5), async (req, res) => {
  const parsed = lead.safeParse(req.body);
  if (!parsed.success)
    return res
      .status(400)
      .json({ error: "Check the email and company details." });
  const { id, email, company, role, band, alerts, call } = parsed.data;
  if (!(await find(id))) return res.sendStatus(404);
  if (!(await reserve("email", email.toLowerCase(), 3, 86400)))
    return res
      .status(429)
      .json({ error: "Daily limit for this address reached." });
  const stored = await db.query(
    "INSERT INTO contacts(report_id,email,company,role,band,alerts,wants_call) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
    [id, email, company, role, band, alerts, call],
  );
  let sent = false;
  if (env.RESEND_API_KEY && env.MAIL_FROM) {
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(8000),
        headers: {
          Authorization: "Bearer " + env.RESEND_API_KEY,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: env.MAIL_FROM,
          to: [email],
          subject: "Your Meterline cost report",
          text:
            "View your report at " +
            url +
            "/r/" +
            id +
            "\nAnyone with this link can see the workload estimates.",
        }),
      });
      sent = response.ok;
      if (sent)
        await db.query("UPDATE contacts SET delivered_at=now() WHERE id=$1", [
          stored.rows[0].id,
        ]);
    } catch {
      console.warn("Email delivery or status update failed");
    }
  }
  res.json({ sent });
});
app.use("/api", (_req, res) => res.sendStatus(404));
app.get("/preview/:id.png", throttle("preview", 240), async (req, res) => {
  const snap = z.uuid().safeParse(req.params.id).success
    ? await find(String(req.params.id))
    : null;
  if (!snap) return res.sendStatus(404);
  const figure = money(snap.savings * 12);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#101014"/><g font-family="sans-serif" fill="#f5f5f7"><path fill="#b9a4f0" d="M80 110l8-20h18l-8 20zm25 0 13-34h18l-13 34zm25 0 19-50h18l-19 50z"/><text x="190" y="108" font-size="52" font-weight="bold">Meterline</text><text x="76" y="270" font-size="46">Potential annual savings</text><text x="70" y="408" fill="#b9a4f0" font-size="${Math.min(120, Math.floor(1550 / figure.length))}" font-weight="bold">${figure}</text><text x="78" y="540" font-size="36">LLM cost report · ${snap.rows.length} workload(s)</text></g></svg>`;
  const fontFamily = process.platform === "win32" ? "Arial" : "DejaVu Sans";
  const fontFiles = ["DejaVuSans.ttf", "DejaVuSans-Bold.ttf"]
    .map((file) => "/usr/share/fonts/truetype/dejavu/" + file)
    .filter((file) => existsSync(file));
  res
    .type("png")
    .set("Cache-Control", "public, max-age=86400")
    .send(
      new Resvg(svg, {
        font: {
          fontFiles,
          loadSystemFonts: fontFiles.length === 0,
          defaultFontFamily: fontFamily,
          sansSerifFamily: fontFamily,
        },
      })
        .render()
        .asPng(),
    );
});
const file = "dist/web/index.html";
if (existsSync(file)) {
  const html = readFileSync(file, "utf8");
  app.use(express.static("dist/web", { index: false }));
  app.get("/r/:id", async (req, res) => {
    const id = req.params.id;
    const snap = z.uuid().safeParse(id).success ? await find(id) : null;
    if (!snap) return res.status(404).send(html);
    const title =
      money(snap.savings * 12) + " potential annual savings | Meterline";
    const image = url + "/preview/" + id + ".png";
    res.send(
      html.replace(
        "<title>Meterline</title>",
        `<title>${title}</title>
 <meta name="robots" content="noindex"><meta property="og:type" content="website"><meta property="og:title" content="${title}"><meta property="og:description" content="Compare monthly LLM spend, recommended models and savings."><meta property="og:url" content="${url}/r/${id}"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:image" content="${image}">`,
      ),
    );
  });
  app.get(["/", "/pricing", "/saved"], (_req, res) => res.send(html));
}
const errors: ErrorRequestHandler = (err, _req, res, _next) => {
  if (res.headersSent) return _next(err);
  const status = [400, 413, 415].includes(err.status) ? err.status : 503;
  console.error("Request failed", status, err.code || err.name);
  res.status(status).json({
    error:
      status === 503
        ? "Service temporarily unavailable. Please retry."
        : "Invalid request.",
  });
};
app.use(errors);
await migrate();
const timer = setInterval(
  () =>
    db
      .query("DELETE FROM quotas WHERE expires < now()")
      .catch(() => console.warn("Quota cleanup failed")),
  3600000,
);
timer.unref();
const server = app.listen(port, () =>
  console.log("Meterline listening on port", port),
);
for (const event of ["SIGTERM", "SIGINT"])
  process.once(event, () => server.close(() => void db.end()));
