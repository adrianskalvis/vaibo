import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { connectDb } from "../scripts/demo/env";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// Punkts 30: lomu gājiens grupas iestatījumos (`docs/dokumentacijai/lomas.md`).
// Viesis un biedrs iestatījumus neredz. Kapteinis maina grupu, izskata pieteikumu, ieceļ un noņem kapteini,
// izņem biedru, maina ielūguma kodu un pārdēvē birku. Globālais administrators pārvalda svešu grupu,
// galvenās grupas redzamība ir slēgta. Biedrs ziņo par grupas birku forumā.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const NAMES = { captain: `e2e-ic${RUN}`, member: `e2e-im${RUN}`, asker: `e2e-ip${RUN}`, stranger: `e2e-is${RUN}`, admin: `e2e-ia${RUN}` } as const;
const CLUB_NAME = `e2e grupa ic${RUN.slice(-6)}`;
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };
const SHOTS = "docs/screens/iestatijumi";
const DENIED = "Iestatījumus maina grupas kapteiņi.";

type Role = keyof typeof NAMES;
const states: Partial<Record<Role, Awaited<ReturnType<BrowserContext["storageState"]>>>> = {};
let slug = "";
let tagSlug = "";

test.use({ reducedMotion: "reduce" });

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

async function query<T extends Record<string, unknown>>(sql: string, params: unknown[]): Promise<T[]> {
  const db = await connectDb();
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.end();
  }
}

async function open(browser: Browser, role: Role | null, viewport = DESKTOP): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ viewport, storageState: role ? states[role] : undefined, reducedMotion: "reduce" });
  const page = await context.newPage();
  return { page, close: () => context.close() };
}

const settingsUrl = () => `/g/${slug}/iestatijumi`;

test.afterAll(async () => {
  await query("update profiles set is_global_admin = false where username = $1", [NAMES.admin]);
  await cleanupTestUsers();
});

test("sagatavo privātu grupu ar biedru un pieteikumu", async ({ browser }) => {
  test.setTimeout(150_000);
  for (const role of Object.keys(NAMES) as Role[]) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await signIn(page, NAMES[role]);
    if (role === "captain") {
      await page.goto("/jauna-grupa");
      await page.getByLabel("Nosaukums").fill(CLUB_NAME);
      await page.getByRole("button", { name: "Privāta" }).click();
      await page.getByRole("button", { name: "Izveidot grupu" }).click();
      await page.waitForURL(/\/g\/e2e-grupa-[^/]+\/cats$/);
      slug = new URL(page.url()).pathname.split("/")[2];
    }
    states[role] = await context.storageState();
    await context.close();
  }
  const users = await query<{ id: string; username: string }>("select id, username from profiles where username = any($1)", [Object.values(NAMES)]);
  const id = (name: string) => users.find((u) => u.username === name)!.id;
  const club = (await query<{ id: string }>("select id from clubs where slug = $1", [slug]))[0].id;
  await query("insert into club_members (club_id, user_id) values ($1, $2)", [club, id(NAMES.member)]);
  await query("insert into club_join_requests (club_id, user_id) values ($1, $2)", [club, id(NAMES.asker)]);
  await query("update profiles set is_global_admin = true where username = $1", [NAMES.admin]);
  tagSlug = (await query<{ slug: string }>("select slug from club_tags where club_id = $1 limit 1", [club]))[0].slug;
});

test("viesis un biedrs iestatījumus neredz", async ({ browser }) => {
  for (const role of [null, "member"] as const) {
    const { page, close } = await open(browser, role);
    await page.goto(settingsUrl());
    await expect(page.getByText(DENIED)).toBeVisible();
    await expect(page.getByRole("heading", { name: "Par grupu" })).toHaveCount(0);
    if (role === "member") {
      // Biedrs redz kanālu "iestatījumi" tikai pogas "Iziet no grupas" dēļ (K cikls 15).
      await expect(page.getByRole("button", { name: "Iziet no grupas" })).toBeVisible();
      await page.goto(`/g/${slug}/cats`);
      await expect(page.getByRole("navigation", { name: "Kanāli" }).getByRole("link", { name: "iestatījumi" })).toHaveCount(1);
    }
    await close();
  }
});

test("kapteinis pārvalda grupu", async ({ browser }) => {
  test.setTimeout(120_000);
  const { page, close } = await open(browser, "captain");
  await page.goto(`/g/${slug}/cats`);
  await page.getByRole("navigation", { name: "Kanāli" }).getByRole("link", { name: "iestatījumi" }).click();
  await page.waitForURL(`**${settingsUrl()}`);
  await expect(page.getByRole("heading", { name: "Grupas iestatījumi" })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/iestatijumi-1440.png`, fullPage: true });

  // Apraksts saglabājas datubāzē.
  await page.getByLabel("Apraksts").fill(`Apraksts ${RUN}`);
  await page.getByRole("button", { name: "Saglabāt" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saglabāts." })).toBeVisible();
  const club = await query<{ description: string }>("select description from clubs where slug = $1", [slug]);
  expect(club[0].description).toBe(`Apraksts ${RUN}`);

  // Pieteikums: apstiprina, un pieteicējs ir biedru sarakstā.
  const requests = page.getByRole("region", { name: /^Pieteikumi/ });
  await expect(requests.getByText(NAMES.asker)).toBeVisible();
  await requests.getByRole("button", { name: "Apstiprināt" }).click();
  const members = page.getByRole("region", { name: /^Biedri \(/ });
  await expect(members.getByText(NAMES.asker)).toBeVisible();
  await expect(page.getByRole("region", { name: /^Pieteikumi/ })).toHaveCount(0);

  // Iecelt par kapteini un noņemt lomu.
  const memberRow = members.getByRole("listitem").filter({ hasText: NAMES.member });
  await memberRow.getByRole("button", { name: "Iecelt par kapteini" }).click();
  await expect(memberRow.getByRole("button", { name: "Noņemt kapteiņa lomu" })).toBeVisible();
  await expect(memberRow.getByRole("button", { name: "Izņemt" })).toHaveCount(0);
  await memberRow.getByRole("button", { name: "Noņemt kapteiņa lomu" }).click();
  await expect(memberRow.getByRole("button", { name: "Iecelt par kapteini" })).toBeVisible();

  // Izņemt biedru ar apstiprinājumu.
  const askerRow = members.getByRole("listitem").filter({ hasText: NAMES.asker });
  await askerRow.getByRole("button", { name: "Izņemt" }).click();
  const removeDialog = page.getByRole("dialog", { name: `Izņemt ${NAMES.asker} no grupas?` });
  await expect(removeDialog).toBeVisible();
  // K cikls 12: "Neļaut ienākt atkal" ieraksta club_bans (v32), un izņemtais parādās aizliegto sarakstā.
  await removeDialog.getByRole("checkbox", { name: "Neļaut ienākt atkal" }).check();
  await page.screenshot({ path: `${SHOTS}/iznemt-1440.png` });
  await removeDialog.getByRole("button", { name: "Izņemt" }).click();
  await expect(members.getByText(NAMES.asker)).toHaveCount(0);
  const gone = await query<{ n: number }>(
    "select count(*)::int as n from club_members m join profiles p on p.id = m.user_id join clubs c on c.id = m.club_id where c.slug = $1 and p.username = $2",
    [slug, NAMES.asker],
  );
  expect(gone[0].n).toBe(0);
  const banned = page.getByRole("region", { name: /^Aizliegts ienākt/ });
  await expect(banned.getByText(NAMES.asker)).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/aizliegti-1440.png`, fullPage: true });
  const bans = () =>
    query<{ n: number }>(
      "select count(*)::int as n from club_bans b join profiles p on p.id = b.user_id join clubs c on c.id = b.club_id where c.slug = $1 and p.username = $2",
      [slug, NAMES.asker],
    );
  expect((await bans())[0].n).toBe(1);

  // Ielūguma kods mainās.
  const code = page.getByTestId("invite-code");
  const before = await code.textContent();
  await page.getByRole("button", { name: "Nomainīt kodu" }).click();
  await expect(page.getByText("Jauns kods gatavs. Vecais vairs neder.")).toBeVisible();
  await expect(code).not.toHaveText(before ?? "");

  // Izņemtais ar jauno kodu neienāk. Pēc "Atļaut ienākt" aizlieguma vairs nav.
  const asker = await open(browser, "asker");
  await asker.page.goto("/atklat");
  // /atklat ir arī grupu pogas "Iekšā", tāpēc formu iesniedz ar Enter kodā.
  const inviteField = asker.page.getByLabel("Ielūguma kods");
  await inviteField.fill((await code.textContent())?.trim() ?? "");
  await inviteField.press("Enter");
  await expect(asker.page.getByRole("alert").filter({ hasText: /aizliegts ienākt/ })).toBeVisible();
  await asker.close();
  await banned.getByRole("button", { name: "Atļaut ienākt" }).click();
  await expect(page.getByRole("region", { name: /^Aizliegts ienākt/ })).toHaveCount(0);
  expect((await bans())[0].n).toBe(0);

  // Birkas pārdēvēšana.
  await page.getByLabel(`Birkas #${tagSlug} nosaukums`).fill(`Jauns ${RUN}`);
  await page.getByRole("button", { name: "Pārdēvēt" }).click();
  await expect(page.getByText("Pārdēvēts.")).toBeVisible();

  // Galvenās grupas iestatījumus kapteinis neredz.
  await page.goto("/g/vaibo/iestatijumi");
  await expect(page.getByText(DENIED)).toBeVisible();
  await close();
});

// K cikls (nakts 4 cikls 3, v34): aizliegums cilvēkam, kas nav biedrs. Pieteikums pazūd, jaunu iesniegt nevar.
test("kapteinis aizliedz ienākt pieteicējam", async ({ browser }) => {
  const club = (await query<{ id: string }>("select id from clubs where slug = $1", [slug]))[0].id;
  const stranger = (await query<{ id: string }>("select id from profiles where username = $1", [NAMES.stranger]))[0].id;
  await query("insert into club_join_requests (club_id, user_id) values ($1, $2)", [club, stranger]);
  const { page, close } = await open(browser, "captain");
  await page.goto(settingsUrl());
  const requests = page.getByRole("region", { name: /^Pieteikumi/ });
  const row = requests.getByRole("listitem").filter({ hasText: NAMES.stranger });
  await row.getByRole("button", { name: "Aizliegt ienākt" }).click();
  const confirm = page.getByRole("dialog", { name: `Aizliegt ${NAMES.stranger} ienākt?` });
  await confirm.waitFor();
  await page.screenshot({ path: `${SHOTS}/aizliegt-pieteicejam-1440.png` });
  await confirm.getByRole("button", { name: "Aizliegt ienākt" }).click();
  const bans = page.getByRole("region", { name: /^Aizliegts ienākt/ });
  await expect(bans.getByText(NAMES.stranger)).toBeVisible();
  await expect(page.getByRole("region", { name: /^Pieteikumi/ }).getByText(NAMES.stranger)).toHaveCount(0);
  await close();

  await expect(query("insert into club_join_requests (club_id, user_id) values ($1, $2)", [club, stranger])).rejects.toThrow(/aizliegts ienākt/i);
});

test("kapteinis telefonā atver iestatījumus no kanālu saraksta", async ({ browser }) => {
  const { page, close } = await open(browser, "captain", MOBILE);
  await page.goto(`/g/${slug}/cats`);
  await page.getByRole("button", { name: `${CLUB_NAME}: kanāli` }).click();
  await page.getByRole("dialog").getByRole("link", { name: "iestatījumi" }).click();
  await page.waitForURL(`**${settingsUrl()}`);
  await expect(page.getByRole("heading", { name: "Par grupu" })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/iestatijumi-390.png`, fullPage: true });
  await close();
});

test("globālais administrators pārvalda svešu grupu, galvenā grupa paliek publiska", async ({ browser }) => {
  const { page, close } = await open(browser, "admin", MOBILE);
  await page.goto(settingsUrl());
  await expect(page.getByRole("heading", { name: "Par grupu" })).toBeVisible();
  await page.getByLabel("Apraksts").fill(`Administrators ${RUN}`);
  await page.getByRole("button", { name: "Saglabāt" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Saglabāts." })).toBeVisible();

  await page.goto("/g/vaibo/iestatijumi");
  await expect(page.getByText("Galvenā grupa vienmēr ir atvērta visiem.")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Ielūguma kods" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Izņemt" })).toHaveCount(0);
  await page.screenshot({ path: `${SHOTS}/iestatijumi-galvena-390.png`, fullPage: true });
  await close();
});

test("biedrs ziņo par grupas birku forumā", async ({ browser }) => {
  const { page, close } = await open(browser, "member");
  await page.goto(`/g/vaibo/forums?grupa=${tagSlug}`);
  const filterBar = page.getByLabel("Izvēlētais filtrs");
  await filterBar.getByRole("button", { name: `Ziņot par birku #${tagSlug}` }).click();
  await page.getByRole("dialog", { name: "Ziņot administratoriem" }).getByRole("button", { name: "Nosūtīt ziņojumu" }).click();
  await expect(page.getByText("Paldies. Administrators to apskatīs.")).toBeVisible();
  const rows = await query<{ n: number }>(
    "select count(*)::int as n from reports r join club_tags t on t.id = r.target_id where r.target_type = 'club_tag' and t.slug = $1",
    [tagSlug],
  );
  expect(rows[0].n).toBe(1);
  await close();
});
