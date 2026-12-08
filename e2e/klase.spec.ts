import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { connectDb } from "../scripts/demo/env";
import { cleanupTestUsers } from "../scripts/test-cleanup";
import { utcToRigaLocal } from "../lib/assignments/time";

// BACKLOG punkts 13: klase, uzdevumi, iesniegšana, vērtējums, atgādinājumi un Classroom imports ar maketa atbildēm.
// Skolotājs T izveido klasi un uzdevumu, skolēns S iesniedz, T novērtē, S redz vērtējumu.
// Classroom: dev serveris palaists ar CLASSROOM_MOCK=1 (playwright.config.ts), Google netiek saukts.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const T = `e2e-kt${RUN}`;
const S = `e2e-ks${RUN}`;
const CLASS_NAME = `E2E grupa klase ${RUN}`;
const SHOTS = "docs/screens/klase";
const WIDTHS = { 390: { width: 390, height: 844 }, 1440: { width: 1440, height: 900 } } as const;
const HOUR_MS = 3_600_000;

const states: Record<string, Awaited<ReturnType<BrowserContext["storageState"]>>> = {};
let slug = "";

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

const card = (page: Page, title: string) =>
  page.getByTestId("assignment").filter({ has: page.getByRole("heading", { name: title, exact: true }) });

test.afterAll(async () => {
  await cleanupTestUsers();
});

test("skolotājs un skolēns ienāk", async ({ browser }) => {
  for (const name of [T, S]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await signIn(page, name);
    states[name] = await context.storageState();
    await context.close();
  }
});

test("skolotājs izveido klasi ar kanālu uzdevumi un nozīmīti", async ({ browser }) => {
  const { page, close } = await open(browser, T);
  await page.goto("/jauna-grupa");
  await page.getByRole("button", { name: /^Klase/ }).click();
  await expect(page.getByText("Klase vienmēr ir privāta")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/jauna-klase-1440.png` });
  await page.getByLabel("Nosaukums").fill(CLASS_NAME);
  await page.getByRole("button", { name: "Izveidot klasi" }).click();
  await page.waitForURL(/\/g\/[^/]+\/uzdevumi$/);
  slug = page.url().split("/g/")[1].split("/")[0];
  await expect(page.getByRole("link", { name: "uzdevumi" }).first()).toBeVisible();
  await expect(page.getByLabel("Biedri").getByText("Skolotāji (1/5)")).toBeVisible();
  await expect(page.getByLabel("Biedri").getByLabel("skolotājs")).toBeVisible();
  await expect(page.getByText("Uzdevumu vēl nav.")).toBeVisible();

  const rows = await query<{ kind: string; visibility: string }>("select kind, visibility from clubs where slug = $1", [slug]);
  expect(rows[0]).toEqual({ kind: "class", visibility: "private" });
  // Skolēns ienāk klasē (ielūguma ceļš ir pārbaudīts flow.spec.ts).
  await query(
    "insert into club_members (club_id, user_id) select c.id, p.id from clubs c, profiles p where c.slug = $1 and p.username = $2",
    [slug, S],
  );
  await close();
});

test("skolotājs izveido uzdevumus ar termiņu", async ({ browser }) => {
  const { page, close } = await open(browser, T);
  await page.goto(`/g/${slug}/uzdevumi`);
  const create = async (title: string, dueInHours: number) => {
    await page.getByRole("button", { name: "Jauns uzdevums" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Nosaukums").fill(title);
    await dialog.getByLabel("Kas jāizdara").fill("Uzraksti funkciju, kas saskaita divus skaitļus, un pievieno testu.");
    await dialog.getByLabel("Termiņš (nav obligāts)").fill(utcToRigaLocal(new Date(Date.now() + dueInHours * HOUR_MS).toISOString()));
    await dialog.getByLabel("Saite (nav obligāta)").fill("https://docs.python.org/3/tutorial/");
    await dialog.getByRole("button", { name: "Publicēt uzdevumu" }).click();
    await expect(dialog).toBeHidden();
    await expect(card(page, title)).toBeVisible();
  };
  await create("Kalkulators", 20);
  await create("Ātrais tests", 1.5);
  await expect(card(page, "Ātrais tests")).toContainText("Termiņš šodien");
  await expect(card(page, "Kalkulators").getByRole("button", { name: "Iesniegumi: 0 no 1" })).toBeVisible();
  await close();
});

test("skolotājs ielādē uzdevumus no Classroom (makets)", async ({ browser }) => {
  const { page, close } = await open(browser, T);
  await page.goto(`/g/${slug}/uzdevumi`);
  const panel = page.getByTestId("classroom-panel");
  await panel.getByRole("button", { name: "Izvēlēties kursu" }).click();
  await panel.getByRole("radio", { name: /Programmēšana 2\. kurss/ }).check();
  await panel.getByRole("button", { name: "Ielādēt uzdevumus" }).click();
  await expect(panel.getByRole("status")).toContainText("Ielādēti 3 uzdevumi");
  await expect(panel).toContainText("Classroom: Programmēšana 2. kurss");
  await expect(page.getByTestId("assignment").filter({ hasText: "no Classroom" })).toHaveCount(3);

  // Atkārtota sinhronizācija nedublē: tie paši 3 uzdevumi.
  await panel.getByRole("button", { name: "Sinhronizēt" }).click();
  await expect(panel.getByRole("status")).toContainText("Ielādēti 3 uzdevumi");
  await page.reload();
  await expect(page.getByTestId("assignment").filter({ hasText: "no Classroom" })).toHaveCount(3);
  await expect(page.getByTestId("assignment").filter({ hasText: "no Classroom" }).first().getByRole("link", { name: "Atvērt Classroom" })).toHaveAttribute(
    "href",
    /^https:\/\/classroom\.google\.com\//,
  );
  await close();
});

test("skolēns redz statusus, iesniedz darbu un saņem atgādinājumus", async ({ browser }) => {
  // Nokavēts uzdevums: termiņš vakar.
  await query(
    `insert into assignments (club_id, title, due_at, created_by)
     select c.id, 'Vakardienas uzdevums', now() - interval '1 day', p.id from clubs c, profiles p where c.slug = $1 and p.username = $2`,
    [slug, T],
  );
  // pg_cron to dara ik pēc 10 minūtēm. Divas palaišanas pēc kārtas nedublē atgādinājumus.
  await query("select vaibo_send_assignment_reminders()", []);
  await query("select vaibo_send_assignment_reminders()", []);
  const reminders = await query<{ kind: string }>(
    "select n.kind from notifications n join profiles p on p.id = n.user_id where p.username = $1 order by n.kind",
    [S],
  );
  // "Kalkulators" (20 h): 24 h. "Ātrais tests" (1,5 h): 24 h un 2 h. Skolotājs neko nesaņem.
  expect(reminders.map((r) => r.kind)).toEqual(["assignment_due_24h", "assignment_due_24h", "assignment_due_2h"]);
  const teacherReminders = await query("select 1 from notifications n join profiles p on p.id = n.user_id where p.username = $1", [T]);
  expect(teacherReminders).toHaveLength(0);

  const { page, close } = await open(browser, S);
  await page.goto(`/g/${slug}/uzdevumi`);
  await expect(page.getByRole("button", { name: "Jauns uzdevums" })).toHaveCount(0);
  await expect(page.getByTestId("classroom-panel")).toHaveCount(0);
  await expect(card(page, "Vakardienas uzdevums").locator('[data-status="late"]')).toHaveText("Nokavēts");
  await expect(card(page, "Kalkulators").locator('[data-status="not_started"]')).toHaveText("Nav sākts");
  const bar = page.getByTestId("reminders");
  await expect(bar).toContainText("Termiņš tuvāko 2 stundu laikā: Ātrais tests");
  await page.screenshot({ path: `${SHOTS}/skolens-1440.png`, fullPage: true });

  await card(page, "Kalkulators").getByRole("button", { name: "Iesniegt darbu" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Darbu redzēs tikai skolotājs");
  await dialog.getByLabel("Komentārs skolotājam (nav obligāts)").fill("Pievienoju arī testus.");
  await dialog.getByLabel("Saite uz darbu (nav obligāta)").fill("https://github.com/e2e/kalkulators");
  await dialog.getByRole("button", { name: "Iesniegt" }).click();
  await expect(dialog).toBeHidden();
  await expect(card(page, "Kalkulators").locator('[data-status="submitted"]')).toHaveText("Iesniegts");

  // "Atzīmēt kā izdarītu" bez faila.
  await card(page, "Ātrais tests").getByRole("button", { name: "Atzīmēt kā izdarītu" }).click();
  await expect(card(page, "Ātrais tests").locator('[data-status="submitted"]')).toHaveText("Iesniegts");

  await bar.getByRole("button", { name: "Skaidrs, paslēpt" }).click();
  await expect(bar).toHaveCount(0);
  await close();
});

test("skolotājs redz, kurš iesniedzis, un novērtē", async ({ browser }) => {
  const { page, close } = await open(browser, T);
  await page.goto(`/g/${slug}/uzdevumi`);
  await card(page, "Kalkulators").getByRole("button", { name: "Iesniegumi: 1 no 1" }).click();
  const dialog = page.getByRole("dialog");
  const row = dialog.getByTestId("submission-row").filter({ hasText: S });
  await expect(row.locator('[data-status="submitted"]')).toHaveText("Iesniegts");
  await expect(row).toContainText("Pievienoju arī testus.");
  await expect(row.getByRole("link", { name: "https://github.com/e2e/kalkulators" })).toBeVisible();
  await row.getByLabel("Vērtējums").fill("9");
  await row.getByLabel("Komentārs skolēnam").fill("Labi testi. Nākamreiz pievieno kļūdu apstrādi.");
  await row.getByRole("button", { name: "Saglabāt" }).click();
  await expect(row.getByRole("status")).toContainText("Vērtējums saglabāts");
  await expect(row.getByRole("button", { name: "Saglabāt" })).toBeEnabled();
  await page.screenshot({ path: `${SHOTS}/skolotajs-iesniegumi-1440.png` });
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.screenshot({ path: `${SHOTS}/skolotajs-1440.png`, fullPage: true });
  await close();
});

test("skolēns redz vērtējumu un vairs nevar atsaukt", async ({ browser }) => {
  const { page, close } = await open(browser, S);
  await page.goto(`/g/${slug}/uzdevumi`);
  const graded = card(page, "Kalkulators");
  await expect(graded.locator('[data-status="graded"]')).toHaveText("Novērtēts");
  await expect(graded.getByTestId("grade")).toContainText("Vērtējums: 9");
  await expect(graded.getByTestId("grade")).toContainText("Labi testi.");
  await expect(graded.getByRole("button", { name: "Atsaukt iesniegumu" })).toHaveCount(0);
  // Skolotāja komentārs ir privāta saruna ar nepilngadīgo, tāpēc tam ir "Ziņot" (v22b).
  await expect(graded.getByTestId("grade").getByRole("button", { name: /Ziņot/ })).toBeVisible();
  await close();
});

test("ekrānuzņēmumi 390 px", async ({ browser }) => {
  for (const [name, file] of [
    [T, "skolotajs-390.png"],
    [S, "skolens-390.png"],
  ] as const) {
    const { page, close } = await open(browser, name, 390);
    await page.goto(`/g/${slug}/uzdevumi`);
    await expect(page.getByTestId("assignment").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await page.screenshot({ path: `${SHOTS}/${file}`, fullPage: true });
    await close();
  }
});

test("gaišais režīms 390 un 1440 px", async ({ browser }) => {
  // Tēma nāk no profila iestatījuma, ne no pārlūka.
  await query("update profiles set theme = 'light' where username = any($1)", [[T, S]]);
  for (const [name, who] of [
    [T, "skolotajs"],
    [S, "skolens"],
  ] as const) {
    for (const width of [390, 1440] as const) {
      const { page, close } = await open(browser, name, width);
      await page.goto(`/g/${slug}/uzdevumi`);
      await expect(page.getByTestId("assignment").first()).toBeVisible();
      await page.screenshot({ path: `${SHOTS}/${who}-gaiss-${width}.png`, fullPage: true });
      await close();
    }
  }
});

test("skolotājs atsaista Classroom, ielādētie uzdevumi paliek", async ({ browser }) => {
  const { page, close } = await open(browser, T);
  await page.goto(`/g/${slug}/uzdevumi`);
  const panel = page.getByTestId("classroom-panel");
  await panel.getByRole("button", { name: "Atsaistīt" }).click();
  await expect(panel.getByRole("status")).toContainText("Classroom atsaistīts");
  await expect(panel.getByRole("button", { name: "Izvēlēties kursu" })).toBeVisible();
  await expect(page.getByTestId("assignment").filter({ hasText: "no Classroom" })).toHaveCount(3);
  const links = await query("select 1 from classroom_links l join clubs c on c.id = l.club_id where c.slug = $1", [slug]);
  expect(links).toHaveLength(0);
  await close();
});
