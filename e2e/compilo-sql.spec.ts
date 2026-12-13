import { expect, test, type Page } from "@playwright/test";

// Vaibo Compilo SQL (BACKLOG 32): PostgreSQL pārlūkā (PGlite smilškastē). Primārā un ārējā atslēga,
// ārējās atslēgas kļūda no PostgreSQL, plpgsql funkcija, tabulas paliek pēc pārlādes (IndexedDB).

const output = (page: Page) => page.getByTestId("compilo-output");
const schema = (page: Page) => page.getByTestId("sql-schema");

async function runSql(page: Page, sql: string) {
  await page.getByRole("textbox", { name: /^Kods,/ }).fill(sql);
  await page.getByRole("button", { name: "Palaist" }).click();
  await expect(page.locator("[data-state]")).toHaveAttribute("data-state", "finished", { timeout: 60_000 });
}

// Momentuzņēmums tiek ierakstīts IndexedDB pēc palaišanas. Pirms pārlādes jāsagaida, ka tas tur ir.
function snapshotCount(page: Page): Promise<number> {
  return page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const req = indexedDB.open("vaibo-compilo", 1);
        req.onupgradeneeded = () => req.result.createObjectStore("sql");
        req.onsuccess = () => {
          const count = req.result.transaction("sql").objectStore("sql").count();
          count.onsuccess = () => {
            resolve(count.result);
            req.result.close();
          };
        };
        req.onerror = () => resolve(-1);
      }),
  );
}

test("SQL: atslēgas, kļūda, funkcija un tabulas pēc pārlādes", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/compilo?valoda=sql");
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });

  await runSql(
    page,
    `create table klases (id int primary key, nosaukums text not null);
create table skoleni (id int primary key, vards text not null, klase_id int not null references klases(id));
insert into klases values (1, '2.P');
insert into skoleni values (1, 'Anna', 1);
select s.vards, k.nosaukums from skoleni s join klases k on k.id = s.klase_id;`,
  );
  await expect(page.getByTestId("sql-result")).toContainText("Anna");
  await expect(page.getByTestId("sql-result")).toContainText("1 rinda");
  await expect(schema(page)).toContainText("Tabulas (2)");
  await expect(schema(page)).toContainText("FK → klases");
  await expect(schema(page)).toContainText("PK");

  await runSql(page, "insert into skoleni values (2, 'Jānis', 99);");
  await expect(output(page)).toContainText('violates foreign key constraint "skoleni_klase_id_fkey"');
  await expect(output(page)).toContainText("Key (klase_id)=(99) is not present");

  await runSql(
    page,
    `create function skolenu_skaits(k int) returns int language plpgsql as $$
begin
  return (select count(*) from skoleni where klase_id = k);
end $$;
select skolenu_skaits(1) as skaits;`,
  );
  await expect(page.getByTestId("sql-result")).toContainText("skaits");
  await expect(schema(page)).toContainText("skolenu_skaits(k integer)");
  await expect.poll(() => snapshotCount(page)).toBe(1);

  await page.reload();
  await expect(schema(page)).toContainText("Tabulas (2)", { timeout: 60_000 });
  await runSql(page, "select vards from skoleni order by id;");
  await expect(page.getByTestId("sql-result")).toContainText("Anna");
  await expect(page.getByTestId("sql-result")).not.toContainText("Jānis");

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Atiestatīt datubāzi" }).click();
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });
});

test("SQL: vēsture, ER shēma, eksports un imports", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/compilo?valoda=sql");
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });

  await runSql(
    page,
    `create table autori (id int primary key, vards text not null);
create table gramatas (id int primary key, nosaukums text, autors_id int references autori(id));
insert into autori values (1, 'Blaumanis');
insert into gramatas values (1, 'Zvejnieka dēls', 1);`,
  );
  await expect(schema(page)).toContainText("Tabulas (2)");

  const history = page.getByTestId("sql-history");
  await history.locator("summary").click();
  await expect(history).toContainText("Vēsture (1)");
  await expect(history).toContainText("create table autori");

  await schema(page).getByRole("button", { name: "Shēma" }).click();
  await expect(page.getByTestId("sql-er").getByRole("img")).toHaveAttribute("aria-label", /2 tabulas, 1 saite/);

  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Eksportēt .sql" }).click();
  const file = await downloading;
  expect(file.suggestedFilename()).toBe("vaibo-datubaze.sql");
  const path = await file.path();
  const { readFileSync } = await import("node:fs");
  const dump = readFileSync(path, "utf8");
  expect(dump).toContain("CREATE TABLE public.gramatas");
  expect(dump).toContain("INSERT INTO public.autori VALUES (1, 'Blaumanis');");

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Atiestatīt datubāzi" }).click();
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });

  await page.getByLabel("Importēt .sql failu").setInputFiles({ name: "vaibo-datubaze.sql", mimeType: "application/sql", buffer: Buffer.from(dump) });
  await expect(schema(page)).toContainText("Tabulas (2)", { timeout: 60_000 });
  await expect(page.getByRole("status")).toHaveText("vaibo-datubaze.sql importēts.");
  await runSql(page, "select g.nosaukums, a.vards from gramatas g join autori a on a.id = g.autors_id;");
  await expect(page.getByTestId("sql-result")).toContainText("Zvejnieka dēls");
  await expect(history).toContainText("Vēsture (2)");

  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Atiestatīt datubāzi" }).click();
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });
});
