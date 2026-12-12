// Dokumentācijas attēli 100 līdz 105 komandām un /help (docs/dokumentacijai/IZMAINAS.md 19. nodaļa).
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/command-screens.ts
// Nelaist vienlaikus ar e2e: abi tīra testa lietotājus.
import { chromium, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../test-cleanup";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const USER = "ekrana-kapteinis";
const CLUB = "/g/vtdt-web";
const SETTLE_MS = 800;
const SAMPLE = [
  "Kas te salūzt? Palaižu ar `node app.js` un dabūju **undefined** pie `fetch`.",
  "```js",
  'const res = await fetch("/api/gif?q=kods");',
  "console.log(res.json());",
  "```",
  "Dokumentācija: https://developer.mozilla.org/docs/Web/API/Response/json",
].join("\n");

async function login(page: Page) {
  await page.goto(`${BASE}/dev-login`);
  await page.getByLabel("Segvārds").fill(USER);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.waitForLoadState("networkidle");
  if (await page.getByRole("heading", { name: /Kas tev patīk/ }).isVisible()) {
    await page.getByRole("button", { name: "Web" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
    await page.getByRole("button", { name: "Pielīmēt" }).click();
    await page.waitForURL(/\/g\//);
  }
  await page.goto(`${BASE}${CLUB}/cats`, { waitUntil: "networkidle" });
  const join = page.getByRole("button", { name: "Iekšā", exact: true });
  if (await join.first().isVisible()) {
    await join.first().click();
    await page.getByRole("textbox", { name: /^Ziņa kanālā / }).waitFor();
  }
}

async function shot(page: Page, n: number, name: string, width: number) {
  await page.waitForTimeout(SETTLE_MS);
  const file = `${OUT}/${n}-${name}-${width}.png`;
  await page.screenshot({ path: file });
  console.log("ok", file);
}

async function run() {
  const browser = await chromium.launch();
  try {
    for (const [i, width] of [390, 1440].entries()) {
      const context = await browser.newContext({
        viewport: { width, height: width < 600 ? 844 : 900 },
        locale: "lv-LV",
        timezoneId: "Europe/Riga",
        reducedMotion: "reduce",
      });
      await context.addCookies([{ name: "theme", value: "dark", url: BASE }]);
      const page = await context.newPage();
      await login(page);
      const box = page.getByRole("textbox", { name: /^Ziņa kanālā / });

      await box.click();
      await box.pressSequentially("/");
      await page.getByRole("listbox", { name: "Komandas" }).waitFor();
      await shot(page, 100 + i, "komandu-izvelne", width);

      await box.press("Escape");
      await box.fill("/help");
      await box.press("Enter");
      await page.getByRole("dialog", { name: "Komandas un noformējums" }).waitFor();
      await shot(page, 102 + i, "help-panelis", width);
      await page.keyboard.press("Escape");

      if (i === 0) {
        await box.fill(SAMPLE);
        await box.press("ControlOrMeta+Enter");
      }
      await page.locator("figure.code-block").filter({ hasText: "/api/gif?q=kods" }).last().waitFor();
      await page.locator("ol > li").last().scrollIntoViewIfNeeded();
      await shot(page, 104 + i, "noformejums-cata", width);
      await context.close();
    }
  } finally {
    await browser.close();
    await cleanupTestUsers();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
