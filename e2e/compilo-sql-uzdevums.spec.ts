import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { connectDb } from "../scripts/demo/env";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// SQL uzdevums ar automātisku pārbaudi (BACKLOG 32, migrācija v40). Skolotājs izveido uzdevumu un iestata pārbaudi:
// sākuma SQL un pareizo vaicājumu. Skolēns risina pagaidu datubāzē: nepareizs vaicājums dod iemeslu,
// pareizs citā rindu secībā dod "Pareizi" un iesniedz darbu. Skolotājs redz iesniegumu ar vaicājumu.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const T = `e2e-sut${RUN}`;
const S = `e2e-sus${RUN}`;
const TITLE = "Otrās klases skolēni";
const SHOTS = "docs/screens/compilo-sql";
// ATTELI=1 saglabā dokumentācijas attēlus 214 līdz 217 (docs/dokumentacijai/atteli).
const DOC_SHOTS = process.env.ATTELI === "1";
const WIDTHS = { 390: { width: 390, height: 844 }, 1440: { width: 1440, height: 900 } } as const;
const SETUP = `create table skoleni (id int primary key, vards text, klase int);
insert into skoleni values (1, 'Zane', 2), (2, 'Anna', 2), (3, 'Pēteris', 1), (4, 'Bruno', 2);`;
const SOLUTION = "select vards from skoleni where klase = 2 order by vards";
const ANSWER = "select vards from skoleni where klase = 2 order by vards desc";

const states: Record<string, Awaited<ReturnType<BrowserContext["storageState"]>>> = {};
let slug = "";

async function query(sql: string, params: unknown[]): Promise<void> {
  const db = await connectDb();
  try {
    await db.query(sql, params);
  } finally {
    await db.end();
  }
}

async function signIn(page: Page, username: string): Promise<void> {
  await page.goto("/dev-login");
  await page.getByLabel("Segvārds").fill(username);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.getByRole("button", { name: "Web" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
  await page.getByRole("button", { name: "Pielīmēt" }).click();
  await page.waitForURL(/\/g\/[^/]+\/cats$/);
}

async function open(browser: Browser, name: string, width: keyof typeof WIDTHS = 1440) {
  const context = await browser.newContext({ viewport: WIDTHS[width], storageState: states[name] });
  const page = await context.newPage();
  return { page, close: () => context.close() };
}

const card = (page: Page) => page.getByTestId("assignment").filter({ has: page.getByRole("heading", { name: TITLE, exact: true }) });

async function docShot(page: Page, name: string): Promise<void> {
  if (!DOC_SHOTS) return;
  await page.screenshot({ path: `docs/dokumentacijai/atteli/${name}.png` });
}

async function check(page: Page, sql: string, expected: string | RegExp) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Tavs vaicājums" }).fill(sql);
  await dialog.getByRole("button", { name: "Pārbaudīt atbildi" }).click();
  await expect(dialog.getByTestId("sql-verdict")).toHaveText(expected, { timeout: 60_000 });
}

test.afterAll(async () => {
  await cleanupTestUsers();
});

test("skolotājs izveido klasi un uzdevumu, skolēns ienāk", async ({ browser }) => {
  for (const name of [T, S]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await signIn(page, name);
    states[name] = await context.storageState();
    await context.close();
  }
  const { page, close } = await open(browser, T);
  await page.goto("/jauna-grupa");
  await page.getByRole("button", { name: /^Klase/ }).click();
  await page.getByLabel("Nosaukums").fill(`E2E grupa SQL uzdevums ${RUN}`);
  await page.getByRole("button", { name: "Izveidot klasi" }).click();
  await page.waitForURL(/\/g\/[^/]+\/uzdevumi$/);
  slug = page.url().split("/g/")[1].split("/")[0];
  await query("insert into club_members (club_id, user_id) select c.id, p.id from clubs c, profiles p where c.slug = $1 and p.username = $2", [slug, S]);

  await page.getByRole("button", { name: "Jauns uzdevums" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nosaukums").fill(TITLE);
  await dialog.getByLabel("Kas jāizdara").fill("Atlasi otrās klases skolēnu vārdus.");
  await dialog.getByRole("button", { name: "Publicēt uzdevumu" }).click();
  await expect(card(page)).toBeVisible();
  await close();
});

test("skolotājs iestata SQL pārbaudi, kļūdainu SQL nesaglabā", async ({ browser }) => {
  test.setTimeout(180_000);
  const { page, close } = await open(browser, T);
  await page.goto(`/g/${slug}/uzdevumi`);
  await card(page).getByRole("button", { name: "Pielikt SQL pārbaudi" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("textbox", { name: "Sākuma SQL" }).fill(SETUP);

  // PostgreSQL kļūda: teksts redzams, pārbaude netiek saglabāta.
  await dialog.getByRole("textbox", { name: "Pareizais vaicājums" }).fill("select vards from skolens");
  await dialog.getByRole("button", { name: "Saglabāt pārbaudi" }).click();
  await expect(dialog.getByRole("alert")).toHaveText("Pārbaude nav saglabāta. SQL kļūda ir zemāk.", { timeout: 60_000 });
  await expect(dialog.getByTestId("sql-task-output")).toContainText('relation "skolens" does not exist');

  await dialog.getByRole("textbox", { name: "Pareizais vaicājums" }).fill(SOLUTION);
  await dialog.getByRole("button", { name: "Saglabāt pārbaudi" }).click();
  await expect(dialog.getByRole("status")).toContainText("Pārbaude saglabāta.", { timeout: 60_000 });
  await expect(dialog.getByTestId("sql-expected")).toContainText("Anna");
  await expect(dialog.getByTestId("sql-expected")).not.toContainText("Pēteris");
  const saveButton = dialog.getByRole("button", { name: "Saglabāt pārbaudi" });
  await expect(saveButton).toBeEnabled({ timeout: 60_000 });
  await page.screenshot({ path: `${SHOTS}/uzdevums-skolotajs-1440.png` });
  await dialog.getByTestId("sql-expected").scrollIntoViewIfNeeded();
  await docShot(page, "215-compilo-sql-uzdevums-skolotajs-1440");
  await page.setViewportSize(WIDTHS[390]);
  await expect(saveButton).toBeEnabled({ timeout: 60_000 });
  await dialog.getByTestId("sql-expected").scrollIntoViewIfNeeded();
  await docShot(page, "214-compilo-sql-uzdevums-skolotajs-390");
  await page.setViewportSize(WIDTHS[1440]);
  await dialog.getByRole("button", { name: "Aizvērt" }).click();
  await expect(card(page).getByRole("button", { name: "Labot SQL pārbaudi" })).toBeVisible();
  await close();
});

test("skolēns izpilda vaicājumu, nepareizs dod iemeslu, pareizs citā secībā iesniedz darbu", async ({ browser }) => {
  test.setTimeout(240_000);
  const { page, close } = await open(browser, S);
  await page.goto(`/g/${slug}/uzdevumi`);
  await expect(card(page).getByRole("button", { name: "Atzīmēt kā izdarītu" })).toHaveCount(0);
  await card(page).getByRole("button", { name: "Risināt SQL" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Tavs vaicājums izpildās pagaidu datubāzē ar skolotāja tabulām.");
  await expect(dialog).toContainText("Rindu secība nav svarīga.");

  // "Izpildīt vaicājumu" rāda rezultātu un kļūdas, neko nesūta.
  await dialog.getByRole("textbox", { name: "Tavs vaicājums" }).fill("select * from skoleni order by id");
  await dialog.getByRole("button", { name: "Izpildīt vaicājumu" }).click();
  await expect(dialog.getByTestId("sql-task-output")).toContainText("Pēteris", { timeout: 60_000 });
  await dialog.getByRole("textbox", { name: "Tavs vaicājums" }).fill("select nav from skoleni");
  await dialog.getByRole("textbox", { name: "Tavs vaicājums" }).press("Control+Enter");
  await expect(dialog.getByTestId("sql-task-output")).toContainText('column "nav" does not exist', { timeout: 60_000 });

  // Katra izpilde sāk ar tīru datubāzi: iepriekšējā dzēšana neietekmē nākamo.
  await check(page, "delete from skoleni; select vards from skoleni", "Rindu skaits nesakrīt. Pārbaudi WHERE.");
  await check(page, "select id from skoleni where klase = 2", "Kolonnas nesakrīt. Pārbaudi, ko atlasi aiz SELECT.");
  await check(page, "select vards from skoleni where klase = 1 or id = 1 or id = 2", "Rindu skaits sakrīt, saturs nē. Pārbaudi WHERE.");
  await check(page, "select vards from skolens", "Vaicājumā ir kļūda. Izlabo to un pārbaudi vēlreiz.");
  await check(page, ANSWER, "Pareizi, darbs iesniegts.");
  await expect(dialog.getByRole("button", { name: "Pārbaudīt atbildi" })).toBeEnabled({ timeout: 60_000 });
  await expect(dialog.getByTestId("sql-task-output")).not.toContainText("skolens", { timeout: 10_000 });
  await page.screenshot({ path: `${SHOTS}/uzdevums-skolens-1440.png` });
  await docShot(page, "217-compilo-sql-uzdevums-skolens-1440");
  await page.setViewportSize(WIDTHS[390]);
  await docShot(page, "216-compilo-sql-uzdevums-skolens-390");
  await page.setViewportSize(WIDTHS[1440]);
  await dialog.getByRole("button", { name: "Aizvērt" }).click();
  await expect(card(page).locator('[data-status="submitted"]')).toBeVisible();
  await expect(card(page).getByRole("button", { name: "Atsaukt iesniegumu" })).toBeVisible();

  await page.setViewportSize(WIDTHS[390]);
  await card(page).getByRole("button", { name: "Risināt SQL" }).click();
  await page.screenshot({ path: `${SHOTS}/uzdevums-skolens-390.png` });
  await close();
});

test("skolotājs redz iesniegumu ar vaicājumu", async ({ browser }) => {
  const { page, close } = await open(browser, T);
  await page.goto(`/g/${slug}/uzdevumi`);
  await card(page).getByRole("button", { name: "Iesniegumi: 1 no 1" }).click();
  const row = page.getByRole("dialog").getByTestId("submission-row").filter({ hasText: S });
  await expect(row).toContainText(ANSWER);
  await close();
});
