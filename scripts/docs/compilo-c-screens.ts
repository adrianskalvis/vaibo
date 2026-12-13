// Dokumentācijas attēli 196 līdz 201: Vaibo Compilo C un C++ (IZMAINAS.md 37. nodaļa, BACKLOG punkts 31).
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/compilo-c-screens.ts
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const QA = "docs/screens/compilo";
const SETTLE_MS = 900;
const COMPILER_LOAD_MS = 180_000;

async function shot(page: Page, n: number, name: string, width: number, settleMs = SETTLE_MS) {
  await page.waitForTimeout(settleMs);
  await page.screenshot({ path: `${OUT}/${n}-${name}-${width}.png` });
  await page.screenshot({ path: `${QA}/${name}-${width}.png` });
  console.log("ok", `${OUT}/${n}-${name}-${width}.png`);
}

async function run() {
  mkdirSync(QA, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const [i, width] of [390, 1440].entries()) {
      const phone = width < 600;
      // Jauns konteksts bez keša: kompilators ielādējas no jauna, tāpēc ielādes gaita ir redzama.
      const context = await browser.newContext({
        viewport: { width, height: phone ? 844 : 900 },
        locale: "lv-LV",
        timezoneId: "Europe/Riga",
        reducedMotion: "reduce",
        hasTouch: phone,
        isMobile: phone,
      });
      await context.addCookies([{ name: "theme", value: "dark", url: BASE }]);
      const page = await context.newPage();
      await page.goto(`${BASE}/compilo?valoda=c`, { waitUntil: "networkidle" });
      await page.getByRole("textbox", { name: "Ievade" }).fill("Ilze");
      await page.getByRole("button", { name: "Palaist" }).click();
      await page.getByText(/Ielādē \d+ no \d+ MB/).waitFor({ timeout: 60_000 });
      // Ielāde no lokālā keša ilgst sekundi, tāpēc attēls uzreiz.
      await shot(page, 196 + i, "compilo-c-ielade", width, 0);
      await page.locator('[data-state="finished"]').waitFor({ timeout: COMPILER_LOAD_MS });
      await shot(page, 198 + i, "compilo-c", width);
      await page.goto(`${BASE}/compilo?valoda=cpp`, { waitUntil: "networkidle" });
      await page.getByRole("textbox", { name: /^Kods,/ }).fill("#include <iostream>\n\nint main() {\n    std::cout << \"Sveiks\" << vards;\n}\n");
      await page.getByRole("button", { name: "Palaist" }).click();
      await page.locator('[data-state="finished"]').waitFor({ timeout: COMPILER_LOAD_MS });
      await shot(page, 200 + i, "compilo-cpp-kluda", width);
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
