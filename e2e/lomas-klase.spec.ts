import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { connectDb } from "../scripts/demo/env";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG K: lomu gājiens klasei (punkts 13). Skolotājs, skolēns, svešinieks un viesis.
// Katra klases lapa 390 un 1440 px: nav 500, nav Next kļūdu loga, nav konsoles kļūdu, nav horizontālas ritjoslas,
// HTML uzdevuma nosaukumā un iesniegumā netiek izpildīts, un katra loma redz tikai savu daļu.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const NAMES = { teacher: `e2e-lt${RUN}`, student: `e2e-ls${RUN}`, outsider: `e2e-lo${RUN}` } as const;
const CLASS_NAME = `E2E grupa lomu klase ${RUN}`;
const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const OVERLAY = "[data-nextjs-dialog-content], [data-nextjs-error-overlay-nav]";
// Ļauni ievaddati: HTML ar skriptu, emoji un garš vārds bez atstarpēm (140 zīmes ir nosaukuma robeža).
const EVIL_TITLE = `<img src=x onerror="window.__xss=1">🔥 ${"Ā".repeat(90)}`;
const EVIL_BODY = `<script>window.__xss=2</script>**trekns** ${"x".repeat(300)}`;
const SAFE_TITLE = "Cikli Python valodā";

type Role = "teacher" | "student" | "outsider" | "guest";
const states: Partial<Record<Exclude<Role, "guest">, Awaited<ReturnType<BrowserContext["storageState"]>>>> = {};
let slug = "";

async function query(sql: string, params: unknown[]): Promise<Record<string, unknown>[]> {
  const db = await connectDb();
  try {
    return (await db.query(sql, params)).rows;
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

test.afterAll(async () => {
  await cleanupTestUsers();
});

test("klase: lietotāji, uzdevumi ar ļauniem ievaddatiem un iesniegums", async ({ browser }) => {
  for (const name of Object.values(NAMES)) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await signIn(page, name);
    states[(Object.keys(NAMES) as (keyof typeof NAMES)[]).find((k) => NAMES[k] === name)!] = await context.storageState();
    await context.close();
  }
  const context = await browser.newContext({ viewport: DESKTOP, storageState: states.teacher });
  const page = await context.newPage();
  await page.goto("/jauna-grupa");
  await page.getByRole("button", { name: /^Klase/ }).click();
  await page.getByLabel("Nosaukums").fill(CLASS_NAME);
  await page.getByRole("button", { name: "Izveidot klasi" }).click();
  await page.waitForURL(/\/g\/[^/]+\/uzdevumi$/);
  slug = page.url().split("/g/")[1].split("/")[0];
  await context.close();

  await query(
    "insert into club_members (club_id, user_id) select c.id, p.id from clubs c, profiles p where c.slug = $1 and p.username = $2",
    [slug, NAMES.student],
  );
  const rows = await query(
    `insert into assignments (club_id, title, description, due_at, created_by)
     select c.id, t.title, $3, now() + interval '3 days', p.id
       from clubs c, profiles p, unnest(array[$4, $5]) as t(title)
      where c.slug = $1 and p.username = $2
     returning id, title`,
    [slug, NAMES.teacher, EVIL_BODY, EVIL_TITLE, SAFE_TITLE],
  );
  const evil = rows.find((r) => r.title === EVIL_TITLE);
  await query(
    "insert into assignment_submissions (assignment_id, user_id, body) select $1, p.id, $3 from profiles p where p.username = $2",
    [evil?.id, NAMES.student, EVIL_BODY],
  );
});

async function checkPage(page: Page, label: string, status: number): Promise<void> {
  expect.soft(status, `${label}: HTTP statuss`).toBeLessThan(500);
  await expect.soft(page.locator(OVERLAY), `${label}: Next kļūdu logs`).toHaveCount(0);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect.soft(overflow, `${label}: horizontāla ritjosla`).toBeLessThanOrEqual(0);
  const xss = await page.evaluate(() => (window as unknown as { __xss?: number }).__xss ?? 0);
  expect.soft(xss, `${label}: HTML izpildījās`).toBe(0);
}

async function checkRole(page: Page, role: Role, path: string, label: string): Promise<void> {
  const reads = role === "teacher" || role === "student";
  if (path.endsWith("/uzdevumi")) {
    await expect.soft(page.getByTestId("assignment"), `${label}: uzdevumu kartītes`).toHaveCount(reads ? 2 : 0);
    await expect.soft(page.getByText(SAFE_TITLE), `${label}: uzdevuma nosaukums`).toHaveCount(reads ? 1 : 0);
    await expect.soft(page.getByRole("button", { name: "Jauns uzdevums" }), `${label}: "Jauns uzdevums"`).toHaveCount(role === "teacher" ? 1 : 0);
    await expect.soft(page.getByTestId("classroom-panel"), `${label}: Classroom panelis`).toHaveCount(role === "teacher" ? 1 : 0);
    // Iesniegumu skaitu redz tikai skolotājs, skolēns redz tikai savu statusu.
    await expect.soft(page.getByRole("button", { name: /^Iesniegumi: / }), `${label}: iesniegumu poga`).toHaveCount(role === "teacher" ? 2 : 0);
    await expect.soft(page.locator('[data-status="submitted"]'), `${label}: savs statuss`).toHaveCount(role === "student" ? 1 : 0);
    if (reads) {
      // HTML parādās kā teksts.
      await expect.soft(page.getByText("<img src=x", { exact: false }).first(), `${label}: HTML kā teksts`).toBeVisible();
    }
  }
  if (path.endsWith("/iestatijumi")) {
    // Skolēns redz aizliegumu. Svešinieks un viesis iestatījumu lapu nedabū vispār.
    await expect.soft(page.getByText("Iestatījumus maina grupas skolotāji."), `${label}: aizliegums`).toHaveCount(role === "student" ? 1 : 0);
    await expect.soft(page.getByTestId("invite-code"), `${label}: ielūguma kods`).toHaveCount(role === "teacher" ? 1 : 0);
    await expect.soft(page.getByRole("button", { name: "Nomainīt kodu" }), `${label}: koda maiņa`).toHaveCount(role === "teacher" ? 1 : 0);
  }
  if (!reads) {
    await expect.soft(page.getByText(EVIL_BODY.slice(0, 20)), `${label}: uzdevuma apraksts`).toHaveCount(0);
    await expect.soft(page.getByText(SAFE_TITLE), `${label}: uzdevuma nosaukums`).toHaveCount(0);
  }
}

const EXPECTED_404 = /Failed to load resource: the server responded with a status of 404/;
const DEV_MEASURE = /Failed to execute 'measure' on 'Performance'.*negative time stamp/;

async function walk(browser: Browser, role: Role): Promise<void> {
  const context = await browser.newContext({ viewport: MOBILE, storageState: role === "guest" ? undefined : states[role] });
  const page = await context.newPage();
  let errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

  for (const path of [`/g/${slug}/uzdevumi`, `/g/${slug}/cats`, `/g/${slug}/iestatijumi`]) {
    errors = [];
    await page.setViewportSize(MOBILE);
    const res = await page.goto(path, { waitUntil: "load" });
    const status = res?.status() ?? 0;
    await page.waitForLoadState("networkidle").catch(() => undefined);
    const label = `${role} ${path}`;
    await checkPage(page, `${label} 390`, status);
    await checkRole(page, role, path, `${label} 390`);
    await page.setViewportSize(DESKTOP);
    await page.waitForTimeout(150);
    await checkPage(page, `${label} 1440`, status);
    const real = errors.filter((e) => !(status === 404 && (EXPECTED_404.test(e) || DEV_MEASURE.test(e))));
    expect.soft(real, `${label}: konsoles kļūdas`).toEqual([]);
  }

  // Skolotājs atver iesniegumu logu: skolēna HTML ir teksts, logs telefonā neiziet ārpus ekrāna.
  if (role === "teacher") {
    await page.setViewportSize(MOBILE);
    await page.goto(`/g/${slug}/uzdevumi`);
    await page.getByRole("button", { name: "Iesniegumi: 1 no 1" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByTestId("submission-row")).toContainText("<script>");
    await checkPage(page, "teacher iesniegumi 390", 200);
    await page.screenshot({ path: "docs/screens/klase/lomas-skolotajs-iesniegumi-390.png" });
  }
  await context.close();
}

for (const role of ["teacher", "student", "outsider", "guest"] as const) {
  test(`klases lomu gājiens: ${role}`, async ({ browser }) => {
    test.setTimeout(120_000);
    await walk(browser, role);
  });
}
