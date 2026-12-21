import { defineConfig } from "@playwright/test";
import { randomUUID } from "node:crypto";
if (!process.env.TEST_WORKER_INDEX)
  process.env.TEST_SCHEMA = "test_" + randomUUID().replaceAll("-", "");
export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  workers: 1,
  globalTeardown: "./tests/cleanup.ts",
  use: {
    baseURL: "http://localhost:3098",
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: {
    command: "node tests/start.ts",
    url: "http://localhost:3098/healthz",
    env: {
      TRUST_PROXY_HOPS: "1",
      PORT: "3098",
      PUBLIC_URL: "http://localhost:3098",
      OPENAI_API_KEY: "",
      RESEND_API_KEY: "",
      BOOKING_URL: "",
    },
    reuseExistingServer: false,
  },
});
