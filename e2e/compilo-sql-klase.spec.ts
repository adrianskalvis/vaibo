import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { connectDb } from "../scripts/demo/env";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// Compilo SQL klasē (BACKLOG 32, migrācija v39). Divi skolēni izveido tabulas Compilo SQL.
// Skolotājs lapā /g/[slug]/sql redz abus skolēnus, viņu tabulas un pēdējos vaicājumus. Skolēns šo lapu neredz.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const T = `e2e-sqt${RUN}`;
const STUDENTS = [`e2e-sqa${RUN}`, `e2e-sqb${RUN}`];
const SHOTS = "docs/screens/compilo-sql";
const WIDTHS = { 390: { width: 390, height: 844 }, 1440: { width: 1440, height: 900 } } as const;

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

async function runSql(page: Page, sql: string) {
  await page.getByRole("textbox", { name: /^Kods,/ }).fill(sql);
  await page.getByRole("button", { name: "Palaist" }).click();
  await expect(page.locator("[data-state]")).toHaveAttribute("data-state", "finished", { timeout: 60_000 });
}

test.afterAll(async () => {
  await cleanupTestUsers();
});

test("skolotājs izveido klasi, divi skolēni ienāk", async ({ browser }) => {
  for (const name of [T, ...STUDENTS]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await signIn(page, name);
    states[name] = await context.storageState();
    await context.close();
  }
  const { page, close } = await open(browser, T);
  await page.goto("/jauna-grupa");
  await page.getByRole("button", { name: /^Klase/ }).click();
  await page.getByLabel("Nosaukums").fill(`E2E grupa SQL klase ${RUN}`);
  await page.getByRole("button", { name: "Izveidot klasi" }).click();
  await page.waitForURL(/\/g\/[^/]+\/uzdevumi$/);
  slug = page.url().split("/g/")[1].split("/")[0];
  for (const s of STUDENTS) {
    await query(
      "insert into club_members (club_id, user_id) select c.id, p.id from clubs c, profiles p where c.slug = $1 and p.username = $2",
      [slug, s],
    );
  }
  await close();
});

test("skolēni izveido tabulas un redz, ka skolotājs tās redz", async ({ browser }) => {
  test.setTimeout(240_000);
  for (const [i, name] of STUDENTS.entries()) {
    const { page, close } = await open(browser, name);
    await page.goto("/compilo?valoda=sql");
    await expect(page.getByTestId("sql-class-notice")).toContainText("Klases skolotāji redz");
    await expect(page.getByTestId("sql-schema")).toContainText("Tabulas (0)", { timeout: 60_000 });
    await runSql(page, `create table skolens${i} (id int primary key, vards text);\ninsert into skolens${i} values (1, 'Anna');`);
    await expect(page.getByTestId("sql-schema")).toContainText("Tabulas (1)");
    // Kopsavilkums aiziet 3 s pēc palaišanas.
    await page.waitForTimeout(4500);
    await close();
  }
});

test("skolotājs redz abu skolēnu tabulas un vaicājumus", async ({ browser }) => {
  const { page, close } = await open(browser, T);
  await page.goto(`/g/${slug}/uzdevumi`);
  await page.getByRole("link", { name: "Skolēnu SQL darbi" }).click();
  await page.waitForURL(new RegExp(`/g/${slug}/sql$`));
  const cards = page.getByTestId("student-sql");
  await expect(cards).toHaveCount(2);
  for (const [i, name] of STUDENTS.entries()) {
    const card = cards.filter({ hasText: name });
    await expect(card).toContainText(`skolens${i}`);
    await expect(card).toContainText("id PK");
    await card.getByText(/Pēdējie vaicājumi/).click();
    await expect(card).toContainText(`create table skolens${i}`);
  }
  await page.screenshot({ path: `${SHOTS}/klase-sql-1440.png`, fullPage: true });
  await page.setViewportSize(WIDTHS[390]);
  await page.screenshot({ path: `${SHOTS}/klase-sql-390.png`, fullPage: true });
  await close();
});

test("skolēns skolotāja lapu neredz", async ({ browser }) => {
  const { page, close } = await open(browser, STUDENTS[0]);
  await page.goto(`/g/${slug}/sql`);
  await expect(page.getByText("Skolēnu SQL darbus redz tikai klases skolotāji.")).toBeVisible();
  await expect(page.getByTestId("student-sql")).toHaveCount(0);
  await close();
});
