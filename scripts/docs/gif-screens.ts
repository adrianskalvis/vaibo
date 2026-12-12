// Dokumentācijas attēli 21 līdz 26 GIF funkcijai (docs/dokumentacijai/IZMAINAS.md 6. nodaļa).
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/gif-screens.ts
// Izmanto īsto GIPHY caur /api/gif, tāpēc vajag GIPHY_API_KEY. Ekrānuzņēmumā kustība izslēgta, GIF rāda nekustīgu kadru.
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

      await page.locator("ol img[src*='media.giphy.com']").last().waitFor();
      await shot(page, 21 + i, "gif-cats", width);

      await page.getByRole("button", { name: "Sūtīt GIF" }).click();
      const dialog = page.getByRole("dialog", { name: "Sūtīt GIF" });
      await dialog.getByRole("button", { name: "Kods", exact: true }).click();
      await dialog.locator("ul img").nth(3).waitFor();
      await page.waitForTimeout(1500);
      await shot(page, 23 + i, "gif-izvele", width);
      await page.keyboard.press("Escape");

      await page.goto(`${BASE}${CLUB}/forums?sort=balsis`, { waitUntil: "networkidle" });
      await page.locator(`a[href^="${CLUB}/forums/"]`).first().click();
      await page.locator("article").waitFor();
      await page.getByRole("button", { name: "Pievienot GIF" }).click();
      const pick = page.getByRole("dialog", { name: "Pievienot GIF" });
      await pick.getByRole("button", { name: "Kaķi", exact: true }).click();
      await pick.locator("ul button").first().waitFor();
      await page.waitForTimeout(800);
      await pick.locator("ul button").first().click();
      await page.getByLabel("Tava atbilde").fill("Mans kaķis, kad redz CSS ar !important");
      await page.getByRole("button", { name: "Atbildēt" }).click();
      const reply = page.locator("article ol > li").last();
      await reply.locator("img[src*='media.giphy.com']").waitFor();
      await page.getByRole("button", { name: "Atbildēt" }).waitFor();
      await page.waitForLoadState("networkidle");
      await reply.scrollIntoViewIfNeeded();
      await shot(page, 25 + i, "gif-forums", width);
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
