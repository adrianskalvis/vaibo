// Dokumentācijas attēli 143 līdz 152 galvenajam forumam (149 līdz 152 gaišajā režīmā) (IZMAINAS.md 26. nodaļa, BACKLOG punkts 29).
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/forum-screens.ts
// Nelaist vienlaikus ar e2e: abi tīra testa lietotājus. Tēmas ir demo dati, ekrānu lietotājs neko nepublicē.
import { chromium, type Browser, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../test-cleanup";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const QA = "docs/screens/forums";
const USER = "ekrana-kapteinis";
const FORUM = `${BASE}/g/vaibo/forums`;
const GROUP = "vtdt-web";
const SETTLE_MS = 900;

async function login(page: Page) {
  await page.goto(`${BASE}/dev-login`);
  await page.getByLabel("Segvārds").fill(USER);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.waitForURL(/\/(ienakt\/sakums|g\/|sakums)/);
  await page.waitForLoadState("networkidle");
  if (page.url().includes("sakums")) {
    await page.getByRole("heading", { name: /Kas tev patīk/ }).waitFor();
    await page.getByRole("button", { name: "Web" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
    await page.getByRole("button", { name: "Pielīmēt" }).click();
    await page.waitForURL(/\/g\//);
  }
  // Grupas birku var pielikt tikai biedrs.
  await page.goto(`${BASE}/g/${GROUP}/cats`, { waitUntil: "networkidle" });
  const join = page.getByRole("button", { name: "Iekšā", exact: true }).first();
  if (await join.isVisible()) {
    await join.click();
    await join.waitFor({ state: "hidden" });
  }
}

async function shot(page: Page, n: number, name: string, width: number) {
  await page.waitForTimeout(SETTLE_MS);
  const file = `${OUT}/${n}-${name}-${width}.png`;
  await page.screenshot({ path: file });
  await page.screenshot({ path: `${QA}/${name}-${width}.png` });
  console.log("ok", file);
}

async function newPage(browser: Browser, width: number, theme: "dark" | "light") {
  const phone = width < 600;
  const context = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    locale: "lv-LV",
    timezoneId: "Europe/Riga",
    reducedMotion: "reduce",
    hasTouch: phone,
    isMobile: phone,
  });
  await context.addCookies([{ name: "theme", value: theme, url: BASE }]);
  const page = await context.newPage();
  await login(page);
  return { context, page };
}

async function openNewTopic(page: Page) {
  await page.goto(`${FORUM}?grupa=${GROUP}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Jauna tēma" }).click();
  const dialog = page.getByRole("dialog", { name: "Jauna tēma" });
  await dialog.getByLabel("Virsraksts").fill("Kā uztaisīt galeriju ar CSS grid?");
  await dialog.getByLabel("Teksts").fill("Gribu 3 kolonnas datorā un 1 telefonā. Ar ko sākt?");
}

async function run() {
  const browser = await chromium.launch();
  try {
    for (const theme of ["dark", "light"] as const) {
      for (const [i, width] of [390, 1440].entries()) {
        const { context, page } = await newPage(browser, width, theme);
        if (theme === "dark") {
          await page.goto(FORUM, { waitUntil: "networkidle" });
          await shot(page, 143 + i, "forums-plusma", width);
          await page.goto(`${FORUM}?birka=jaut%C4%81jums&grupa=${GROUP}`, { waitUntil: "networkidle" });
          await shot(page, 145 + i, "forums-filtrs", width);
          await openNewTopic(page);
          await shot(page, 147 + i, "forums-jauna-tema", width);
        } else {
          await page.goto(FORUM, { waitUntil: "networkidle" });
          await shot(page, 149 + i, "forums-plusma-gaiss", width);
          await openNewTopic(page);
          await shot(page, 151 + i, "forums-jauna-tema-gaiss", width);
        }
        await context.close();
      }
    }
  } finally {
    await browser.close();
    await cleanupTestUsers();
  }
}

run().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
