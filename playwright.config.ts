import { defineConfig, devices } from "@playwright/test";

// /dev-login strādā tikai izstrādes režīmā, tāpēc testi palaiž `next dev`.
const PORT = 3000;

export default defineConfig({
  testDir: "e2e",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: [["list"]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    locale: "lv-LV",
    timezoneId: "Europe/Riga",
    trace: "retain-on-failure",
  },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: {
    command: "npm run dev",
    port: PORT,
    reuseExistingServer: true,
    // Classroom imports e2e testos lieto maketa atbildes (lib/classroom/fixtures.ts). Produkcijā tas nekad neieslēdzas.
    // GitHub repozitoriji vaibo-demo/* nāk no lib/github/fixtures.ts (projekta cilne "Kods", punkts 28).
    env: { CLASSROOM_MOCK: "1", GITHUB_MOCK: "1" },
    timeout: 120_000,
  },
});
