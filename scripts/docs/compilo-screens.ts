// Dokumentācijas attēli 163 līdz 172 Vaibo Compilo (IZMAINAS.md 29. nodaļa, BACKLOG punkts 31). Viesis, bez ienākšanas.
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/compilo-screens.ts
import { chromium, type Browser, type Page } from "@playwright/test";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const QA = "docs/screens/compilo";
const SETTLE_MS = 900;

async function shot(page: Page, n: number, name: string, width: number) {
  await page.waitForTimeout(SETTLE_MS);
  await page.screenshot({ path: `${OUT}/${n}-${name}-${width}.png` });
  await page.screenshot({ path: `${QA}/${name}-${width}.png` });
  console.log("ok", `${OUT}/${n}-${name}-${width}.png`);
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
  return { context, page: await context.newPage() };
}

async function runExample(page: Page, lang: string) {
  await page.goto(`${BASE}/compilo?valoda=${lang}`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Palaist" }).click();
  await page.locator('[data-state="finished"]').waitFor({ timeout: 90_000 });
}

async function run() {
  const browser = await chromium.launch();
  try {
    for (const [i, width] of [390, 1440].entries()) {
      const { context, page } = await newPage(browser, width, "dark");
      await page.goto(`${BASE}/compilo`, { waitUntil: "networkidle" });
      await shot(page, 163 + i, "compilo-sakums", width);
      await runExample(page, "python");
      await shot(page, 165 + i, "compilo-python", width);
      await page.goto(`${BASE}/compilo?valoda=html`, { waitUntil: "networkidle" });
      await shot(page, 167 + i, "compilo-html", width);
      await page.goto(`${BASE}/compilo?valoda=javascript`, { waitUntil: "networkidle" });
      await page.getByRole("textbox", { name: /^Kods,/ }).fill('console.log("sāku");\nnavTadas();\n');
      await page.getByRole("button", { name: "Palaist" }).click();
      await page.locator('[data-state="finished"]').waitFor();
      await shot(page, 169 + i, "compilo-kluda", width);
      await context.close();
    }
    for (const [i, width] of [390, 1440].entries()) {
      const { context, page } = await newPage(browser, width, "light");
      await runExample(page, "php");
      await shot(page, 171 + i, "compilo-php-gaiss", width);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
