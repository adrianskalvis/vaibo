import { expect, test, type Page } from "@playwright/test";

// Compilo SQL (BACKLOG 32): "Jauna datubāze" (līdz 3, katrai savas tabulas un vēsture) un mācību ieteikums.
// Viesis: datubāzes glabājas tikai šajā pārlūkā, mākonis netiek aiztikts.

const schema = (page: Page) => page.getByTestId("sql-schema");
const dbs = (page: Page) => page.getByTestId("sql-databases");
const tip = (page: Page) => page.getByTestId("sql-tip");

async function runSql(page: Page, sql: string) {
  await page.getByRole("textbox", { name: /^Kods,/ }).fill(sql);
  await page.getByRole("button", { name: "Palaist" }).click();
  await expect(page.locator("[data-state]")).toHaveAttribute("data-state", "finished", { timeout: 60_000 });
}

test("SQL: divas datubāzes ar savām tabulām, ieteikums seko tabulām", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/compilo?valoda=sql");
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });
  await expect(dbs(page).getByRole("button", { name: "Galvenā", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(tip(page)).toHaveAttribute("data-tip", "table");

  await runSql(page, "create table skoleni (id int primary key, vards text);");
  await expect(schema(page)).toContainText("Tabulas (1)");
  await expect(tip(page)).toHaveAttribute("data-tip", "fk");
  await tip(page).locator("summary").click();
  await tip(page).getByRole("button", { name: "Ielikt redaktorā" }).click();
  await expect(page.getByRole("textbox", { name: /^Kods,/ })).toHaveValue(/references skoleni\(id\)/);

  // Jaunā datubāze ir tukša un kļūst aktīva.
  await dbs(page).getByRole("button", { name: "Jauna datubāze" }).click();
  await expect(dbs(page).getByRole("button", { name: "Datubāze 2", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });
  await runSql(page, "create table preces (nosaukums text);");
  await expect(schema(page)).toContainText("preces");
  await expect(tip(page)).toHaveAttribute("data-tip", "pk");

  // Atpakaļ galvenajā: skoleni ir, preces nav.
  await dbs(page).getByRole("button", { name: "Galvenā", exact: true }).click();
  await expect(schema(page)).toContainText("skoleni", { timeout: 60_000 });
  await expect(schema(page)).not.toContainText("preces");

  // Pēc pārlādes saraksts un tabulas paliek.
  await page.waitForTimeout(500);
  await page.reload();
  await expect(dbs(page).getByRole("button", { name: "Datubāze 2", exact: true })).toBeVisible({ timeout: 60_000 });
  await dbs(page).getByRole("button", { name: "Datubāze 2", exact: true }).click();
  await expect(schema(page)).toContainText("preces", { timeout: 60_000 });

  // Trešā ir pēdējā, ceturtā nav atļauta.
  await dbs(page).getByRole("button", { name: "Jauna datubāze" }).click();
  await expect(dbs(page).getByRole("button", { name: "Datubāze 3", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(dbs(page).getByRole("button", { name: "Jauna datubāze" })).toBeDisabled();

  // Dzēšana: Datubāze 3 pazūd, aktīva ir galvenā.
  page.once("dialog", (d) => void d.accept());
  await dbs(page).getByRole("button", { name: "Dzēst datubāzi" }).click();
  await expect(dbs(page).getByRole("button", { name: "Datubāze 3", exact: true })).toHaveCount(0);
  await expect(dbs(page).getByRole("button", { name: "Galvenā", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(schema(page)).toContainText("skoleni", { timeout: 60_000 });
});
