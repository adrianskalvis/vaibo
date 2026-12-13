// Dokumentācijas attēli 218 līdz 221: Compilo SQL "Jauna datubāze" un ieteikums (IZMAINAS.md 44. nodaļa, BACKLOG 32).
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/compilo-sql-dbs-screens.ts
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const QA = "docs/screens/compilo";
const SETTLE_MS = 900;
const LOAD_MS = 60_000;

async function shot(page: Page, n: number, name: string, width: number) {
  await page.waitForTimeout(SETTLE_MS);
  await page.screenshot({ path: `${OUT}/${n}-${name}-${width}.png`, fullPage: width === 390 });
  await page.screenshot({ path: `${QA}/${name}-${width}.png`, fullPage: width === 390 });
  console.log("ok", `${OUT}/${n}-${name}-${width}.png`);
}

async function runSql(page: Page, sql: string) {
  await page.getByRole("textbox", { name: /^Kods,/ }).fill(sql);
  await page.getByRole("button", { name: "Palaist" }).click();
  await page.locator('[data-state="finished"]').waitFor({ timeout: LOAD_MS });
}

async function run() {
  mkdirSync(QA, { recursive: true });
  const browser = await chromium.launch();
  try {
    for (const [i, width] of [390, 1440].entries()) {
      const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 } });
      await page.goto(`${BASE}/compilo?valoda=sql`);
      await page.getByTestId("sql-schema").getByText("Tabulas (0)").waitFor({ timeout: LOAD_MS });
      await runSql(page, "create table skoleni (id int primary key, vards text not null);\ninsert into skoleni values (1, 'Anna');\nselect * from skoleni;");
      await page.getByTestId("sql-tip").locator("summary").click();
      await shot(page, 218 + i, "compilo-sql-ieteikums", width);
      await page.getByRole("button", { name: "Jauna datubāze" }).click();
      await page.getByTestId("sql-schema").getByText("Tabulas (0)").waitFor({ timeout: LOAD_MS });
      await runSql(page, "create table preces (id serial primary key, nosaukums text);");
      await shot(page, 220 + i, "compilo-sql-datubazes", width);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
