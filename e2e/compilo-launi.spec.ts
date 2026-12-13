import { expect, test, type Page } from "@playwright/test";

// K cikls 10 (nakts 4): ļauni ievaddati un smilškastes robežas Compilo SQL un C valodai.
// HTML un skripti tabulu, kolonnu, funkciju nosaukumos un vērtībās parādās kā teksts sarakstā,
// shēmā, rezultātu tabulā un vēsturē. SQL netiek pie servera failiem un programmām.
// JavaScript nevar ar viltotu "sql" ziņu pārrakstīt SQL datubāzi. C netiek pie failiem.

const XSS = "<img src=x onerror=window.__xss=1>";
const output = (page: Page) => page.getByTestId("compilo-output");
const schema = (page: Page) => page.getByTestId("sql-schema");

async function pick(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Valodas" }).getByRole("button", { name, exact: true }).click();
}

async function runCode(page: Page, code: string, timeout = 60_000) {
  await page.getByRole("textbox", { name: /^Kods,/ }).fill(code);
  await page.getByRole("button", { name: "Palaist" }).click();
  await expect(page.locator("[data-state]")).toHaveAttribute("data-state", "finished", { timeout });
}

async function resetSql(page: Page) {
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "Atiestatīt datubāzi" }).click();
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });
}

async function expectNoXss(page: Page) {
  expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  expect(await page.evaluate(() => [...document.scripts].some((el) => el.textContent?.includes("__xss")))).toBe(false);
}

test("SQL: HTML nosaukumos un vērtībās ir teksts sarakstā, shēmā, tabulā un vēsturē", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/compilo?valoda=sql");
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });

  const longName = "ļ".repeat(63);
  await runCode(
    page,
    `create table "${XSS}" (id int primary key, "<script>window.__xss=2</script>" text);
create table "${longName}" (id int primary key, ref int references "${XSS}"(id));
create function "<b>f</b>"() returns text language sql as $$ select '<svg onload=window.__xss=3>' $$;
insert into "${XSS}" values (1, '${XSS} 😀🔥 ${"x".repeat(2000)}');
select * from "${XSS}" union all select 2, "<b>f</b>"();`,
  );
  const result = page.getByTestId("sql-result");
  await expect(result).toContainText("<svg onload=window.__xss=3>");
  await expect(result).toContainText("😀🔥");
  await expect(result).toContainText("2 rindas");
  await expect(schema(page)).toContainText("Tabulas (2)");
  await expect(schema(page)).toContainText(XSS);
  await expect(schema(page)).toContainText("<b>f</b>()");

  await schema(page).getByRole("button", { name: "Shēma" }).click();
  await expect(page.getByTestId("sql-er").getByRole("img")).toHaveAttribute("aria-label", /2 tabulas, 1 saite/);
  // Shēma garus nosaukumus saīsina ar "…", tāpēc pārbauda sākumu.
  await expect(page.getByTestId("sql-er")).toContainText(XSS.slice(0, 26));

  const history = page.getByTestId("sql-history");
  await history.locator("summary").click();
  await expect(history).toContainText(`create table "${XSS}"`);
  await expectNoXss(page);

  await resetSql(page);
});

test("SQL netiek pie servera failiem un programmām, un neizdevusies palaišana neko nesaglabā", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/compilo?valoda=sql");
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });

  // PGlite nevar palaist programmas: COPY FROM PROGRAM iestrēgst līdz 10 s limitam, un palaišana netiek saglabāta.
  await runCode(page, "create table t (x text);\ncopy t from program 'id';\nselect * from t;", 30_000);
  await expect(output(page)).toContainText(/Apturēts|Kļūda/);
  await expect(output(page)).not.toContainText("uid=");
  await runCode(page, "select 1 as viens;");
  await expect(page.getByTestId("sql-result")).toContainText("viens");
  await expect(schema(page)).toContainText("Tabulas (0)");

  await runCode(page, "select pg_read_file('/etc/passwd');");
  await expect(output(page)).not.toContainText("root:");
  await runCode(page, "create extension dblink;");
  await expect(output(page)).toContainText("Kļūda");
  await expectNoXss(page);
});

test("JavaScript ar viltotu sql ziņu nemaina SQL datubāzi", async ({ page }) => {
  test.setTimeout(180_000);
  await page.goto("/compilo?valoda=sql");
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });

  await pick(page, "JavaScript");
  await runCode(
    page,
    [
      `const fake = { type: "sql", schema: { tables: [{ name: "viltota", columns: [] }], functions: [] }, snapshot: new Blob(["x"]) };`,
      `try { postMessage(fake); } catch (e) {}`,
      `try { self.parent && self.parent.postMessage(fake, "*"); } catch (e) {}`,
      `console.log("sūtīts");`,
    ].join("\n"),
  );
  await expect(output(page)).toContainText("sūtīts");

  await pick(page, "SQL");
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });
  await expect(schema(page)).not.toContainText("viltota");
  // Viltotā ziņa nesa arī momentuzņēmumu: pēc pārlādes IndexedDB datubāze joprojām ir tukša.
  await page.reload();
  await expect(schema(page)).toContainText("Tabulas (0)", { timeout: 60_000 });
  await runCode(page, "select count(*) as tabulas from information_schema.tables where table_schema = 'public';");
  await expect(page.getByTestId("sql-result")).toContainText("0");
});

// C failu sistēma ir tikai WASI atmiņā (fd funkcijas atgriež 52), tāpēc fopen dod NULL jebkuram ceļam.
test("C programma netiek pie failiem, un HTML izvadē ir teksts", async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto("/compilo");
  await pick(page, "C");
  await runCode(
    page,
    [
      "#include <stdio.h>",
      "int main(void) {",
      '  FILE *f = fopen("/etc/passwd", "r");',
      '  printf("fails: %s\\n", f ? "atvērts" : "bloķēts");',
      `  printf("${XSS}\\n");`,
      "  return 0;",
      "}",
    ].join("\n"),
    240_000,
  );
  await expect(output(page)).toContainText("fails: bloķēts");
  await expect(output(page)).toContainText(XSS);
  await expectNoXss(page);
});
