import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { connectDb } from "../scripts/demo/env";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 9: draugi un Cmd+K meklēšana ar diviem lietotājiem.
// A sūta pieprasījumu no B profila, B pieņem lapā /draugi, abi redz viens otru.
// Pēc tam A bloķē B: B vairs neredz A draugu sarakstu un nevar sūtīt pieprasījumu.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const A = `e2e-fa${RUN}`;
const B = `e2e-fb${RUN}`;
const SHOTS = "docs/screens/draugi";
const WIDTHS = { 390: { width: 390, height: 844 }, 1440: { width: 1440, height: 900 } } as const;

const states: Record<string, Awaited<ReturnType<BrowserContext["storageState"]>>> = {};
let demoFriend = "";

async function query<T extends Record<string, unknown>>(sql: string, params: unknown[]): Promise<T[]> {
  const db = await connectDb();
  try {
    return (await db.query<T>(sql, params)).rows;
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

test.afterAll(async () => {
  await cleanupTestUsers();
});

test("divi lietotāji ienāk", async ({ browser }) => {
  for (const name of [A, B]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await signIn(page, name);
    states[name] = await context.storageState();
    await context.close();
  }
  // A vēl viens draugs no demo datiem, lai A draugu sarakstā ir ko slēpt arī pēc bloķēšanas.
  const rows = await query<{ a: string; demo: string; demo_name: string }>(
    `select (select id from profiles where username = $1) a, p.id demo, p.username demo_name
       from profiles p where p.username not like 'e2e-%' order by p.username limit 1`,
    [A],
  );
  demoFriend = rows[0].demo_name;
  await query("insert into friendships (requester_id, addressee_id, status, responded_at) values ($1, $2, 'accepted', now())", [rows[0].a, rows[0].demo]);
});

test("A sūta pieprasījumu no B profila", async ({ browser }) => {
  const { page, close } = await open(browser, A);
  await page.goto(`/u/${B}`);
  await page.getByRole("button", { name: "Pievienot draugu" }).click();
  await expect(page.getByText("Pieprasījums nosūtīts")).toBeVisible();
  await expect(page.getByRole("button", { name: "Atsaukt" })).toBeVisible();
  await close();
});

test("B pieņem lapā /draugi, abi redz viens otru", async ({ browser }) => {
  const b = await open(browser, B);
  await b.page.goto("/draugi");
  const row = b.page.getByRole("listitem").filter({ hasText: A });
  await expect(row).toBeVisible();
  await row.getByRole("button", { name: "Pieņemt" }).click();
  const friends = b.page.getByRole("region", { name: /^Draugi/ });
  await expect(friends.getByRole("link", { name: A })).toBeVisible();
  await expect(b.page.getByText("Jaunu pieprasījumu nav.")).toBeVisible();

  // B redz A draugu sarakstu A profilā.
  await b.page.goto(`/u/${A}`);
  await expect(b.page.getByRole("heading", { name: /^Draugi \(2\)/ })).toBeVisible();
  await expect(b.page.getByRole("link", { name: demoFriend })).toBeVisible();
  await b.close();

  const a = await open(browser, A);
  await a.page.goto("/draugi");
  await expect(a.page.getByRole("region", { name: /^Draugi/ }).getByRole("link", { name: B })).toBeVisible();
  await a.close();
});

test("A bloķē B: B neredz A draugus un nevar sūtīt pieprasījumu", async ({ browser }) => {
  const a = await open(browser, A);
  await a.page.goto(`/u/${B}`);
  await a.page.getByRole("button", { name: "Bloķēt" }).click();
  const dialog = a.page.getByRole("dialog", { name: `Bloķēt ${B}?` });
  await dialog.getByRole("button", { name: "Bloķēt" }).click();
  await expect(a.page.getByRole("button", { name: "Atbloķēt" })).toBeVisible();
  await a.page.goto("/draugi");
  await expect(a.page.getByRole("region", { name: "Bloķētie" }).getByRole("link", { name: B })).toBeVisible();
  await a.close();

  const b = await open(browser, B);
  await b.page.goto(`/u/${A}`);
  await expect(b.page.getByRole("heading", { name: A, level: 2 })).toBeVisible();
  await expect(b.page.getByRole("heading", { name: /^Draugi \(/ })).toHaveCount(0);
  await expect(b.page.getByRole("link", { name: demoFriend })).toHaveCount(0);
  // v19b: bloķētais saņem tādu pašu atbildi kā parasts pieprasījums (bez kļūdas), bet rinda netiek izveidota.
  const add = b.page.getByRole("button", { name: "Pievienot draugu" });
  if (await add.count()) {
    await add.click();
    await expect(add).toBeEnabled();
    await expect(b.page.getByRole("alert").filter({ hasText: /\S/ })).toHaveCount(0);
  }
  const pending = await query(
    `select 1 from friendships f join profiles r on r.id = f.requester_id join profiles t on t.id = f.addressee_id
      where r.username = $1 and t.username = $2 and f.status = 'pending'`,
    [B, A],
  );
  expect(pending).toHaveLength(0);
  await b.close();

  const a2 = await open(browser, A);
  await a2.page.goto("/draugi");
  await expect(a2.page.getByRole("listitem").filter({ hasText: B }).getByRole("button", { name: "Pieņemt" })).toHaveCount(0);
  await a2.close();
});

test("Cmd+K atrod B pēc segvārda un Enter atver profilu", async ({ browser }) => {
  const { page, close } = await open(browser, A);
  await page.goto("/draugi");
  await page.keyboard.press("ControlOrMeta+K");
  const dialog = page.getByRole("dialog", { name: "Meklēt" });
  await dialog.getByRole("combobox", { name: "Meklēt" }).fill(B);
  await expect(dialog.getByRole("option", { name: new RegExp(B) })).toBeVisible();
  await page.keyboard.press("Enter");
  await page.waitForURL(new RegExp(`/u/${B}$`));
  await expect(dialog).toHaveCount(0);
  await close();
});

test("ekrānuzņēmumi 390 un 1440", async ({ browser }) => {
  for (const width of [390, 1440] as const) {
    const { page, close } = await open(browser, A, width);
    await page.goto("/draugi");
    await page.screenshot({ path: `${SHOTS}/draugi-${width}.png`, fullPage: true });
    await page.goto(`/u/${demoFriend}`);
    await expect(page.getByRole("button", { name: "Bloķēt" })).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/profils-${width}.png` });
    await page.keyboard.press("ControlOrMeta+K");
    await page.getByRole("combobox", { name: "Meklēt" }).fill("e2e-f");
    await expect(page.getByRole("option").first()).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/meklesana-${width}.png` });
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: "Meklēt" })).toHaveCount(0);
    await close();
  }
});
