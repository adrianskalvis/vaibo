// Dokumentācijas attēli 202 līdz 209: Vaibo Compilo SQL (IZMAINAS.md 38. un 39. nodaļa, BACKLOG punkts 32).
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/compilo-sql-screens.ts
import { mkdirSync } from "node:fs";
import { chromium, type Page } from "@playwright/test";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const QA = "docs/screens/compilo";
const SETTLE_MS = 900;
const LOAD_MS = 60_000;

const SETUP = `create table klases (id int primary key, nosaukums text not null);
create table skoleni (id int primary key, vards text not null, klase_id int not null references klases(id));
insert into klases values (1, '2.P'), (2, '3.P');
insert into skoleni values (1, 'Anna', 1), (2, 'Jānis', 1), (3, 'Ilze', 2);
create function skolenu_skaits(k int) returns int language plpgsql as $$
begin
  return (select count(*) from skoleni where klase_id = k);
end $$;
select k.nosaukums as klase, skolenu_skaits(k.id) as skoleni
from klases k order by k.id;`;

async function shot(page: Page, n: number, name: string, width: number) {
  await page.waitForTimeout(SETTLE_MS);
  await page.screenshot({ path: `${OUT}/${n}-${name}-${width}.png` });
  await page.screenshot({ path: `${QA}/${name}-${width}.png` });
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
      const phone = width < 600;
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
      await page.goto(`${BASE}/compilo?valoda=sql`, { waitUntil: "networkidle" });
      await page.getByTestId("sql-schema").waitFor({ timeout: LOAD_MS });
      await runSql(page, SETUP);
      await shot(page, 202 + i, "compilo-sql", width);
      await runSql(page, "insert into skoleni values (4, 'Pēteris', 99);");
      await shot(page, 204 + i, "compilo-sql-kluda", width);
      // 39. nodaļa: ER shēma, vēsture un pogas eksportam un importam.
      await page.getByTestId("sql-schema").getByRole("button", { name: "Shēma" }).click();
      await page.getByTestId("sql-er").scrollIntoViewIfNeeded();
      await shot(page, 206 + i, "compilo-sql-shema", width);
      await page.getByTestId("sql-history").locator("summary").click();
      await page.getByTestId("sql-history").scrollIntoViewIfNeeded();
      await shot(page, 208 + i, "compilo-sql-vesture", width);
      page.once("dialog", (d) => d.accept());
      await page.getByRole("button", { name: "Atiestatīt datubāzi" }).click();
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
