import { expect, test, type BrowserContext, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// Compilo SQL mākoņa kopija (BACKLOG 32, migrācija v38). Lietotājs izveido tabulu vienā pārlūkā.
// Otrs konteksts ar to pašu sesiju, bet tukšu IndexedDB un localStorage ("cits dators") redz to pašu tabulu.
// Beigās "Atiestatīt datubāzi" izdzēš arī mākoņa kopiju.
const USER = `e2e-sqlc${Date.now().toString(36)}`;
const SHOTS = "docs/screens/compilo-sql";

test.afterAll(async () => {
  await cleanupTestUsers();
});

async function signIn(page: Page, user = USER): Promise<void> {
  await page.goto("/dev-login");
  await page.getByLabel("Segvārds").fill(user);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.getByRole("button", { name: "Web" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
  await page.getByRole("button", { name: "Pielīmēt" }).click();
  await page.waitForURL(/\/g\/[^/]+\/cats$/);
}

async function runSql(page: Page, sql: string) {
  await page.getByRole("textbox", { name: /^Kods,/ }).fill(sql);
  await page.getByRole("button", { name: "Palaist" }).click();
  await expect(page.locator("[data-state]")).toHaveAttribute("data-state", "finished", { timeout: 60_000 });
}

// Mākoņa stāvoklis localStorage: { dirty, etag }. Augšupielāde ir pabeigta, kad dirty ir false un etag ir.
// suffix: "" galvenajai datubāzei, ":db2" otrajai (lib/compilo/sql-databases.ts slotKey).
function cloudState(page: Page, suffix = ""): Promise<{ dirty: boolean; etag: string | null } | null> {
  return page.evaluate((end) => {
    const key = Object.keys(localStorage).find((k) => k.startsWith("compilo:sql:cloud:") && (end ? k.endsWith(end) : !k.includes(":db")));
    return key ? JSON.parse(localStorage.getItem(key) ?? "null") : null;
  }, suffix);
}

test("SQL datubāze no mākoņa citā pārlūkā un atiestatīšana", async ({ browser }) => {
  test.setTimeout(240_000);
  const first = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const a = await first.newPage();
  await signIn(a);
  await a.goto("/compilo?valoda=sql");
  await expect(a.getByTestId("sql-schema")).toContainText("Tabulas (0)", { timeout: 60_000 });
  await runSql(a, "create table makonis (id int primary key, teksts text);\ninsert into makonis values (1, 'no pirmā datora');");
  await expect(a.getByTestId("sql-schema")).toContainText("Tabulas (1)");
  await expect.poll(async () => (await cloudState(a))?.dirty, { timeout: 60_000 }).toBe(false);
  expect((await cloudState(a))?.etag).toBeTruthy();

  // Tikai sīkdatnes: tā pati sesija, bet bez IndexedDB un localStorage.
  const { cookies } = await first.storageState();
  const second: BrowserContext = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: { cookies, origins: [] } });
  const b = await second.newPage();
  await b.goto("/compilo?valoda=sql");
  await expect(b.getByRole("status")).toContainText("Datubāze ielādēta no mākoņa.", { timeout: 60_000 });
  await expect(b.getByTestId("sql-schema")).toContainText("Tabulas (1)", { timeout: 60_000 });
  await expect(b.getByTestId("sql-schema")).toContainText("makonis");
  await b.screenshot({ path: `${SHOTS}/makonis-390.png`, fullPage: true });
  await runSql(b, "select teksts from makonis;");
  await expect(b.getByTestId("sql-result")).toContainText("no pirmā datora");

  b.once("dialog", (dialog) => void dialog.accept());
  await b.getByRole("button", { name: "Atiestatīt datubāzi" }).click();
  await expect(b.getByTestId("sql-schema")).toContainText("Tabulas (0)", { timeout: 60_000 });
  // Atiestatīšana izdzēš mākoņa kopiju. Pirmais pārlūks pēc pārlādes izdzēš arī savu vietējo datubāzi.
  await expect.poll(async () => (await cloudState(b))?.etag, { timeout: 60_000 }).toBeNull();
  await a.reload();
  await expect(a.getByRole("status")).toContainText("Datubāze atiestatīta citā pārlūkā.", { timeout: 60_000 });
  await expect(a.getByTestId("sql-schema")).toContainText("Tabulas (0)", { timeout: 60_000 });
  await a.screenshot({ path: `${SHOTS}/makonis-1440.png` });

  await second.close();
  await first.close();
});

// "Jauna datubāze" (migrācija v41): otrā datubāze ir savā mākoņa failā <id>/db2.tar.gz un parādās citā pārlūkā.
test("otrā SQL datubāze no mākoņa citā pārlūkā un dzēšana", async ({ browser }) => {
  test.setTimeout(240_000);
  const first = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const a = await first.newPage();
  await signIn(a, `${USER}b`);
  await a.goto("/compilo?valoda=sql");
  await expect(a.getByTestId("sql-schema")).toContainText("Tabulas (0)", { timeout: 60_000 });
  await a.getByRole("button", { name: "Jauna datubāze" }).click();
  await expect(a.getByRole("button", { name: "Datubāze 2", exact: true })).toHaveAttribute("aria-pressed", "true");
  await runSql(a, "create table otra (id int primary key);");
  await expect(a.getByTestId("sql-schema")).toContainText("otra");
  await expect.poll(async () => (await cloudState(a, ":db2"))?.dirty, { timeout: 60_000 }).toBe(false);

  const { cookies } = await first.storageState();
  const second = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: { cookies, origins: [] } });
  const b = await second.newPage();
  await b.goto("/compilo?valoda=sql");
  const other = b.getByRole("button", { name: "Datubāze 2", exact: true });
  await expect(other).toBeVisible({ timeout: 60_000 });
  await expect(b.getByTestId("sql-schema")).not.toContainText("otra");
  await other.click();
  await expect(b.getByTestId("sql-schema")).toContainText("otra", { timeout: 60_000 });

  b.once("dialog", (dialog) => void dialog.accept());
  await b.getByRole("button", { name: "Dzēst datubāzi" }).click();
  await expect(other).toHaveCount(0);
  await expect.poll(async () => (await cloudState(b, ":db2"))?.etag, { timeout: 60_000 }).toBeNull();

  await second.close();
  await first.close();
});
