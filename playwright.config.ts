import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  use: {
    baseURL: "http://localhost:3000",
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: {
    command: "npm start",
    url: "http://localhost:3000/healthz",
    reuseExistingServer: !process.env.CI,
  },
});
