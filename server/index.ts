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
import { accounts, checkAlerts } from "./accounts.ts";
import { description, extract, localExtract } from "./intake.ts";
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
// Only the standalone calculator may be embedded. No account UI or report data is loaded there.
app.use((req, res, next) => {
  if (req.path === "/widget") {
    res.removeHeader("X-Frame-Options");
    res.set(
      "Content-Security-Policy",
      String(res.getHeader("Content-Security-Policy")).replace(
        "frame-ancestors 'self'",
        "frame-ancestors *",
      ),
    );
  }
  if (req.path === "/embed.js")
    res.set("Cross-Origin-Resource-Policy", "cross-origin");
  next();
});
app.use(
  "/api",
  express.json({ limit: "16kb", inflate: false }),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method === "POST" &&
      (!req.is("application/json") ||
        ["cross-site", "same-site"].includes(req.get("sec-fetch-site") || ""))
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
  if (env.OPENAI_API_KEY && (await reserve("budget", "global", 400, 86400))) {
    try {
      return res.json({
        ...(await extract(input.data.text, env.OPENAI_API_KEY)),
        source: "OpenAI",
      });
    } catch {
      console.warn("Primary intake failed");
    }
  }
  if (env.OLLAMA_URL) {
    try {
      return res.json({
        ...(await localExtract(input.data.text, env.OLLAMA_URL)),
        source: "Ollama",
      });
    } catch {
      console.warn("Local intake unavailable");
    }
  }
  res.status(503).json({ error: "AI extraction unavailable." });
});
app.use("/api", accounts);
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
app.use("/api", (_req, res) => res.sendStatus(404));
app.get("/preview/:id.png", throttle("preview", 240), async (req, res) => {
  const snap = z.uuid().safeParse(req.params.id).success
    ? await find(String(req.params.id))
    : null;
  if (!snap) return res.sendStatus(404);
  const figure = money(snap.savings * 12);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="#101014"/><g font-family="sans-serif" fill="#f5f5f7"><path fill="#b9a4f0" d="M80 110l8-20h18l-8 20zm25 0 13-34h18l-13 34zm25 0 19-50h18l-19 50z"/><text x="190" y="108" font-size="52" font-weight="bold">Meterline</text><text x="76" y="270" font-size="46">Potential annual savings</text><text x="70" y="408" fill="#b9a4f0" font-size="${Math.min(120, Math.floor(1550 / figure.length))}" font-weight="bold">${figure}</text><text x="78" y="540" font-size="36">LLM cost report · ${snap.rows.length} workload${snap.rows.length === 1 ? "" : "s"}</text></g></svg>`;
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
    // Reuse the public snapshot for the first paint instead of fetching it twice.
    const initial = JSON.stringify({ id, snapshot: snap, booking }).replaceAll(
      "<",
      "\\u003c",
    );
    res.send(
      html.replace(
        "<title>Meterline</title>",
        () => `<title>${title}</title>
 <script type="application/json" id="initial-report">${initial}</script>
 <meta name="robots" content="noindex"><meta property="og:type" content="website"><meta property="og:title" content="${title}"><meta property="og:description" content="Compare monthly LLM spend, recommended models and savings."><meta property="og:url" content="${url}/r/${id}"><meta property="og:image" content="${image}"><meta name="twitter:card" content="summary_large_image"><meta name="twitter:title" content="${title}"><meta name="twitter:image" content="${image}">`,
      ),
    );
  });
  app.get(["/", "/pricing", "/saved", "/embed", "/widget"], (_req, res) =>
    res.send(html),
  );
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
const runAlerts = () =>
  checkAlerts().catch(() => console.warn("Could not refresh price alerts"));
void runAlerts();
setInterval(runAlerts, 15 * 60 * 1000).unref();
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
