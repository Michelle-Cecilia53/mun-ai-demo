import { defineConfig, devices } from "@playwright/test";
const baseURL = process.env.MUN_E2E_URL ?? "http://127.0.0.1:3000";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  expect: { timeout: 12000 },
  reporter: "list",
  use: {
    baseURL,
    headless: true,
    viewport: { width: 1440, height: 1000 },
    channel: "msedge",
  },
  webServer: {
    command: `npm run dev -- --port ${Number(new URL(baseURL).port) || 3000}`,
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120000,
  },
  projects: [{ name: "desktop", use: { browserName: "chromium" } }],
});
