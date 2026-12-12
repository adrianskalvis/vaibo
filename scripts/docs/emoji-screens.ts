// Dokumentācijas attēli 13 līdz 20 emoji funkcijai (docs/dokumentacijai/IZMAINAS.md 5. nodaļa).
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/emoji-screens.ts
import { chromium, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../test-cleanup";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const USER = "ekrana-kapteinis";
const CLUB = "/g/vtdt-web";
const SETTLE_MS = 800;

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

async function shot(page: Page, n: number, name: string, width: number, fullPage = false) {
  await page.waitForTimeout(SETTLE_MS);
  const file = `${OUT}/${String(n).padStart(2, "0")}-${name}-${width}.png`;
  await page.screenshot({ path: file, fullPage });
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

      await shot(page, 13 + i, "emoji-reakcijas-cats", width);

      const box = page.getByRole("textbox", { name: /^Ziņa kanālā / });
      await box.click();
      await box.pressSequentially("tas ir :uguns");
      await page.getByRole("listbox", { name: "Emoji ieteikumi" }).waitFor();
      await shot(page, 15 + i, "emoji-pabeigsana", width);
      await box.fill("");

      await page.getByRole("button", { name: "Ielikt emoji" }).click();
      await page.getByRole("dialog", { name: "Emoji" }).getByRole("button", { name: "Sejas" }).waitFor();
      await shot(page, 17 + i, "emoji-izvele", width);
      await page.keyboard.press("Escape");

      await page.goto(`${BASE}${CLUB}/forums?sort=balsis`, { waitUntil: "networkidle" });
      await page.locator(`a[href^="${CLUB}/forums/"]`).first().click();
      await page.locator("article").waitFor();
      await shot(page, 19 + i, "emoji-forums", width);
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
