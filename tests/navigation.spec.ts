import { test, expect } from "@playwright/test";
test("themes, keyboard dropdown, CSV review and undo", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Light" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.evaluate(() => document.activeViewTransition?.finished);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  const provider = page.getByRole("combobox", { name: "Provider" });
  await provider.click();
  await expect(page.getByRole("option", { name: "OpenAI" })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Anthropic" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(provider).toHaveText("Anthropic");
  await page.getByText("Import CSV").click();
  await page
    .locator("input[type=file]")
    .setInputFiles("public/usage-example.csv");
  await expect(page.getByText("Workload 2")).toBeVisible();
  await page.getByText("Confirm workloads").click();
  await expect(page.locator(".amount")).toContainText("$828.00");
  await page.getByText("Undo replacement").click();
  await expect(provider).toHaveText("Anthropic");
});
test("navigation drawer, pricing search and widget preview", async ({
  page,
}) => {
  await page.setViewportSize({ width: 720, height: 632 });
  await page.goto("/");
  await page.getByLabel("Open navigation").click();
  await page.getByRole("link", { name: "Model pricing" }).click();
  await page.getByLabel("Search pricing").fill("astra");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await page.getByLabel("Open navigation").click();
  await page.getByRole("link", { name: "Embed widget" }).click();
  const widget = page.frameLocator("iframe");
  await widget.getByLabel("Requests / month").fill("50000");
  await expect(widget.getByText("$400.00")).toBeVisible();
  await page.getByRole("combobox", { name: "Widget theme" }).click();
  await page.getByRole("option", { name: "Light" }).click();
  await expect(widget.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.locator("textarea")).toHaveValue(/data-theme="light"/);
});
