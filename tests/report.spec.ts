import { test, expect } from "@playwright/test";
import { example } from "../src/engine";
import { readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
test("calculator, retention, public report, preview and contact privacy", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.setViewportSize({ width: 1440, height: 960 });
  await page.goto("/");
  await expect(page.getByText("$800.00", { exact: false })).toBeVisible();
  async function shot(name: string) {
    await page.evaluate(() => document.fonts.ready);
    if (process.env.CAPTURE)
      await page.screenshot({ path: "docs/" + name + ".png", fullPage: true });
  }
  await shot("optimizer");
  await page.getByLabel("Requests / month", { exact: true }).fill("250000");
  await page.reload();
  await expect(
    page.getByLabel("Requests / month", { exact: true }),
  ).toHaveValue("250,000");
  await page.getByLabel("Duplicate workload").click();
  await page.getByLabel("Remove workload").last().click();
  await page.getByRole("button", { name: "Load example" }).click();
  await page.getByText("Optimize costs").click();
  await expect(page.getByText("Cost report", { exact: true })).toBeVisible();
  await shot("report");
  const link = page.url();
  const id = link.split("/").pop();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /preview/,
  );
  const png = await request.get("/preview/" + id + ".png");
  expect(png.headers()["content-type"]).toContain("image/png");
  expect((await png.body()).length).toBeGreaterThan(10000);
  // A valid PNG can still be missing text if the runtime lacks fonts.
  const ink = await page.evaluate(async () => {
    const image = new Image();
    image.src = document.querySelector<HTMLMetaElement>(
      'meta[property="og:image"]',
    )!.content;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 630;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    return ctx
      .getImageData(70, 300, 1060, 115)
      .data.filter((v, i) => i % 4 === 2 && v > 180).length;
  });
  expect(ink).toBeGreaterThan(1000);
  await expect(page.getByText(/Public estimate/)).toHaveCount(0);
  await page.locator('input[name="email"]').fill("local@example.org");
  await page.getByRole("button", { name: "Email report", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("Report saved");
  expect(
    (await (await page.request.get("/api/account")).json()).email,
  ).toBeNull();
  expect(
    (
      await request.post("/api/email-report", {
        data: { id, email: "local@example.org", alerts: true },
      })
    ).status(),
  ).toBe(400);
  await page.getByRole("button", { name: "Sign in for price alerts" }).click();
  const challenge = page.waitForResponse((r) => r.url().endsWith("/api/login"));
  await page.getByText("Continue with email").click();
  const auth = await (await challenge).json();
  const code = readFileSync(
    join(tmpdir(), process.env.TEST_SCHEMA + ".code"),
    "utf8",
  );
  await page.locator("input[name=code]").fill(code);
  await page.getByText("Verify code").click();
  await page.getByText("Company details (optional)").click();
  expect(
    (
      await request.post("/api/verify", { data: { id: auth.id, code } })
    ).status(),
  ).toBe(400);
  await page.locator('input[name="company"]').fill("Test Private Co");
  await page.getByText("Email me when prices drop or savings change").click();
  await page.getByRole("button", { name: "Save and email report" }).click();
  await expect(page.getByRole("status")).toContainText("Report saved");
  expect(
    (await request.post("/api/save", { data: { id, alerts: false } })).status(),
  ).toBe(401);
  const publicData = await (await request.get("/api/reports/" + id)).text();
  expect(publicData).not.toMatch(
    /local@example.org|Test Private Co|email|company/,
  );
  await page.getByRole("link", { name: "Saved reports" }).click();
  await page.getByText("Alerts on").click();
  await expect(page.getByText("Alerts off")).toBeVisible();
  await page.locator('main a[href^="/r/"]').first().click();
  await expect(page).toHaveURL(link);
  await page.getByRole("link", { name: "Model pricing" }).click();
  await expect(
    page.getByRole("heading", { name: "Model pricing" }),
  ).toBeVisible();
  await shot("pricing");
  expect(errors).toEqual([]);
});
test("mobile form, invalid input and AI fallback", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  if (process.env.CAPTURE)
    await page.screenshot({ path: "docs/mobile.png", fullPage: true });
  await page.getByText("Describe with AI").click();
  await page.getByLabel("Description").fill("One support chatbot on OpenAI");
  await page.getByText("Extract workloads").click();
  await expect(page.getByRole("alert")).toContainText("manually");
  await page.getByText("Confirm workloads").click();
  await page.getByLabel("Input tokens", { exact: true }).fill("");
  await expect(page.getByText("Optimize costs")).toBeDisabled();
  await page.getByText("Reset").click();
  await page.getByText("Optimize costs").click();
  await expect(page.getByText("Annual savings")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});
test("mock extraction needs confirmation", async ({ page }) => {
  await page.route("**/api/intake", (route) =>
    route.fulfill({ json: { lines: [{ ...example, inferred: ["output"] }] } }),
  );
  await page.goto("/");
  await page.getByText("Describe with AI").click();
  await page
    .getByLabel("Description")
    .fill("An application with 100,000 calls");
  await page.getByText("Extract workloads").click();
  await expect(page.getByText("Inferred", { exact: true })).toBeVisible();
  await expect(page.getByText("Current spend")).toHaveCount(0);
  await page.getByText("Confirm workloads").click();
  await expect(page.getByText("Current spend")).toBeVisible();
});
test("server rejects extra fields and bounds intake", async ({ request }) => {
  expect(
    (
      await request.post("/api/reports", {
        data: [{ ...example, email: "test@example.org" }],
      })
    ).status(),
  ).toBe(400);
  expect(
    (
      await request.post("/api/intake", { data: { text: "x".repeat(2001) } })
    ).status(),
  ).toBe(400);
});
test("concurrent intake requests respect the shared IP quota", async ({
  request,
}) => {
  // Repeated runs share a database. Give each run its own quota bucket.
  const ip = "192.0.2." + (42 + test.info().repeatEachIndex);
  const responses = await Promise.all(
    Array.from({ length: 9 }, () =>
      request.post("/api/intake", {
        headers: { "X-Forwarded-For": ip },
        data: { text: "Support chatbot with daily requests" },
      }),
    ),
  );
  expect(responses.filter((r) => r.status() === 503)).toHaveLength(8);
  expect(responses.filter((r) => r.status() === 429)).toHaveLength(1);
});
