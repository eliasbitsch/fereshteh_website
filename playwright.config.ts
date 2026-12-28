import { defineConfig, devices } from "@playwright/test";

/**
 * The tests change content, so they only run against the throw-away copy that
 * tests/e2e/serve.sh starts.
 */
export default defineConfig({
  testDir: "./tests/e2e",
  outputDir: ".e2e/results",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  use: {
    baseURL: "http://localhost:3105",
    actionTimeout: 10_000,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
    launchOptions: { args: ["--disable-features=WebXR"] },
  },
  projects: [
    { name: "setup", testMatch: "setup.ts" },
    {
      name: "admin",
      testMatch: "admin/*.spec.ts",
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"], storageState: ".e2e/state.json" },
    },
    {
      name: "site",
      testMatch: "site/*.spec.ts",
      dependencies: ["setup"],
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
