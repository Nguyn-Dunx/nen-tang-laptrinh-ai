import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:13000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev -- --port 13000",
    url: "http://127.0.0.1:13000",
    timeout: 90_000,
    reuseExistingServer: false,
    env: { BACKEND_URL: "http://127.0.0.1:18089" },
  },
});
