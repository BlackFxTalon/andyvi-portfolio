import { defineConfig, devices } from "@playwright/test";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 4321);
const host = "127.0.0.1";
const basePath = process.env.PORTFOLIO_TARGET === "pages" ? "/andyvi-portfolio/" : "/";
const baseURL = `http://${host}:${port}${basePath}`;
const serve = `node tests/e2e/support/serve-dist.mjs ${host} ${port} ${basePath}`;
const skipBuild = process.env.PLAYWRIGHT_SKIP_BUILD === "1";

export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: "./test-results/e2e",
  fullyParallel: false,
  reporter: [["list"], ["html", { outputFolder: "playwright-report", open: "never" }]],
  timeout: 45_000,
  expect: {
    timeout: 7_500,
  },
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    {
      name: "chromium",
      use: {
        ...devices["Desktop Chrome"],
      },
    },
  ],
  webServer: {
    command: skipBuild ? serve : `npm run build && ${serve}`,
    url: baseURL,
    timeout: 120_000,
    reuseExistingServer: false,
  },
});
