import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  workers: 1,
  reporter: "list",
  outputDir: "../.local/frontend-e2e-results",
  use: {
    baseURL: "http://127.0.0.1:13000",
    trace: "retain-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run build && npm run start -- --port 13000",
    url: "http://127.0.0.1:13000",
    timeout: 180_000,
    reuseExistingServer: false,
    env: { BACKEND_URL: "http://127.0.0.1:18089", NEXT_DIST_DIR: ".next-e2e" },
  },
});
