import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Browsers are installed inside the repo (git-ignored) rather than the user profile.
process.env.PLAYWRIGHT_BROWSERS_PATH ??= path.join(__dirname, ".cache", "ms-playwright");

/**
 * Browser end-to-end tests (npm run test:e2e).
 * Runs the production build of the frontend against the real Supabase project
 * with temporary test accounts (created in global-setup, deleted in
 * global-teardown). Browsers are stored in .cache/ms-playwright.
 */
const PORT = Number(process.env.E2E_PORT ?? 3100);

export default defineConfig({
  testDir: "tests/e2e",
  // Files run side by side; the tests inside one file stay in order.
  fullyParallel: false,
  workers: Number(process.env.E2E_WORKERS ?? 6),
  retries: 0,
  timeout: 180_000,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report" }]],
  globalSetup: "./tests/e2e/global-setup.ts",
  globalTeardown: "./tests/e2e/global-teardown.ts",
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: `npm run start -w frontend -- -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
