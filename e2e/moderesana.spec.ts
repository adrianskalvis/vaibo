import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { connectDb } from "../scripts/demo/env";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// Cikls 21 (BACKLOG K): tēmu un atbilžu dzēšana pēc lomām un ziņojuma izskatīšana.
// Biedrs dzēš savu tēmu. Forums kopš punkta 29 ir tikai galvenajā grupā, un to moderē tikai globālie administratori:
// grupas kapteinis svešu tēmu un atbildi dzēst nevar, globālais administrators dzēš atbildi un noņem ziņoto tēmu.
// Izdzēstais paliek datubāzē (v18 mīkstā dzēšana), bet forumā to neredz neviens.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const NAMES = { member: `e2e-mb${RUN}`, captain: `e2e-mk${RUN}`, admin: `e2e-ma${RUN}` } as const;
const CLUB_NAME = `e2e grupa mk${RUN.slice(-6)}`;
const MOBILE = { width: 390, height: 844 };
const FORUM = "/g/vaibo/forums";

type Role = keyof typeof NAMES;
interface Fixture {
  slug: string;
  ids: Record<Role, string>;
  memberTopic: string;
  reportedTopic: string;
  captainTopic: string;
  memberComment: string;
  reportId: string;
}

const states: Partial<Record<Role, Awaited<ReturnType<BrowserContext["storageState"]>>>> = {};
let fx: Fixture;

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

async function topic(club: string, author: string, title: string): Promise<string> {
  const rows = await query<{ id: string }>(
    "insert into posts (club_id, author_id, title, body, tags) values ($1, $2, $3, 'Tēmas teksts testam', '{pārējais}') returning id",
    [club, author, title],
  );
  return rows[0].id;
}

// Biedru, tēmas, atbildi un ziņojumu ieliek tieši datubāzē: rakstīšanu jau pārbauda citi testi.
async function seed(slug: string): Promise<Fixture> {
  const users = await query<{ id: string; username: string }>("select id, username from profiles where username = any($1)", [Object.values(NAMES)]);
  const id = (name: string) => users.find((u) => u.username === name)!.id;
  const ids = { member: id(NAMES.member), captain: id(NAMES.captain), admin: id(NAMES.admin) };
  const own = (await query<{ id: string }>("select id from clubs where slug = $1", [slug]))[0].id;
  await query("insert into club_members (club_id, user_id, role) values ($1, $2, 'member') on conflict do nothing", [own, ids.member]);
  // Tēmas ir galvenajā forumā (punkts 29).
  const club = (await query<{ id: string }>("select id from clubs where is_main", []))[0].id;
  const memberTopic = await topic(club, ids.member, `Mana tēma ${RUN}`);
  const reportedTopic = await topic(club, ids.member, `Ziņotā tēma ${RUN}`);
  const captainTopic = await topic(club, ids.captain, `Kapteiņa tēma ${RUN}`);
  const comment = await query<{ id: string }>("insert into comments (post_id, author_id, body) values ($1, $2, $3) returning id", [
    captainTopic,
    ids.member,
    `Biedra atbilde ${RUN}`,
  ]);
  const report = await query<{ id: string }>(
    "insert into reports (reporter_id, target_type, target_id, reason) values ($1, 'post', $2, 'Surogātpasts') returning id",
    [ids.captain, reportedTopic],
  );
  return { slug, ids, memberTopic, reportedTopic, captainTopic, memberComment: comment[0].id, reportId: report[0].id };
}

async function open(browser: Browser, role: Role): Promise<{ page: Page; close: () => Promise<void> }> {
  const context = await browser.newContext({ viewport: MOBILE, storageState: states[role] });
  const page = await context.newPage();
  return { page, close: () => context.close() };
}

const topicUrl = (id: string) => `${FORUM}/${id}`;

test.afterAll(async () => {
  await query("update profiles set is_global_admin = false where username = $1", [NAMES.admin]);
  await cleanupTestUsers();
});

// Dzēšana tagad ir izvēlnē ar trim punktiem (punkts 26). Savam ierakstam "Dzēst", svešam "Noņemt tēmu" vai "Noņemt atbildi".
const MENU = { post: "Tēmas darbības", comment: "Atbildes darbības" } as const;
const DELETE_ITEM = /^(Dzēst|Noņemt tēmu|Noņemt atbildi)$/;

async function deleteCount(scope: Page | Locator, page: Page, kind: keyof typeof MENU): Promise<number> {
  const button = scope.getByRole("button", { name: MENU[kind] }).first();
  if ((await button.count()) === 0) return 0;
  await button.click();
  // Datorā izvēlne ir "menu", telefonā logs no apakšas ("dialog") ar pogām.
  const menu = page.getByRole("menu", { name: MENU[kind] }).or(page.getByRole("dialog", { name: MENU[kind] }));
  await expect(menu).toBeVisible();
  const n = await menu.getByRole("menuitem", { name: DELETE_ITEM }).or(menu.getByRole("button", { name: DELETE_ITEM })).count();
  await page.keyboard.press("Escape");
  return n;
}

async function startDelete(scope: Page | Locator, page: Page, kind: keyof typeof MENU): Promise<void> {
  await scope.getByRole("button", { name: MENU[kind] }).first().click();
  const menu = page.getByRole("menu", { name: MENU[kind] }).or(page.getByRole("dialog", { name: MENU[kind] }));
  await menu.getByRole("menuitem", { name: DELETE_ITEM }).or(menu.getByRole("button", { name: DELETE_ITEM })).click();
}

test("moderēšana: lietotāji, kapteiņa grupa un dati", async ({ browser }) => {
  test.setTimeout(120_000);
  let slug = "";
  for (const role of ["member", "captain", "admin"] as const) {
    const context = await browser.newContext();
    const page = await context.newPage();
    await signIn(page, NAMES[role]);
    if (role === "captain") {
      await page.goto("/jauna-grupa");
      await page.getByLabel("Nosaukums").fill(CLUB_NAME);
      await page.getByRole("button", { name: "Izveidot grupu" }).click();
      await page.waitForURL(/\/g\/e2e-grupa-[^/]+\/cats$/);
      slug = new URL(page.url()).pathname.split("/")[2];
    }
    states[role] = await context.storageState();
    await context.close();
  }
  await query("update profiles set is_global_admin = true where username = $1", [NAMES.admin]);
  fx = await seed(slug);
});

test("biedrs dzēš savu tēmu, svešai tēmai pogas nav", async ({ browser }) => {
  const { page, close } = await open(browser, "member");
  await page.goto(topicUrl(fx.captainTopic));
  await expect(page.getByRole("heading", { name: `Kapteiņa tēma ${RUN}` })).toBeVisible();
  expect(await deleteCount(page, page, "post")).toBe(0);
  // Savu atbildi kapteiņa tēmā biedrs var dzēst.
  expect(await deleteCount(page, page, "comment")).toBe(1);

  await page.goto(topicUrl(fx.memberTopic));
  await startDelete(page, page, "post");
  const dialog = page.getByRole("dialog", { name: "Dzēst tēmu?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Dzēst tēmu" }).click();
  await page.waitForURL(new RegExp(`${FORUM}$`));
  await expect(page.getByText(`Mana tēma ${RUN}`)).toHaveCount(0);
  await expect(page.getByText(`Kapteiņa tēma ${RUN}`)).toBeVisible();

  const res = await page.goto(topicUrl(fx.memberTopic));
  expect(res?.status()).toBe(404);
  const rows = await query("select deleted_at is not null as gone, deleted_by from posts where id = $1", [fx.memberTopic]);
  expect(rows[0]).toEqual({ gone: true, deleted_by: fx.ids.member });
  await close();
});

test("grupas kapteinis galvenajā forumā svešu tēmu un atbildi dzēst nevar", async ({ browser }) => {
  const { page, close } = await open(browser, "captain");
  await page.goto(topicUrl(fx.reportedTopic));
  await expect(page.getByRole("heading", { name: `Ziņotā tēma ${RUN}` })).toBeVisible();
  expect(await deleteCount(page, page, "post")).toBe(0);
  await page.goto(topicUrl(fx.captainTopic));
  const memberReply = page.getByRole("listitem").filter({ hasText: `Biedra atbilde ${RUN}` });
  await expect(memberReply).toBeVisible();
  expect(await deleteCount(memberReply, page, "comment")).toBe(0);
  await close();
});

test("globālais administrators dzēš biedra atbildi", async ({ browser }) => {
  const { page, close } = await open(browser, "admin");
  await page.goto(topicUrl(fx.captainTopic));
  await expect(page.getByText(`Biedra atbilde ${RUN}`)).toBeVisible();
  await startDelete(page.getByRole("listitem").filter({ hasText: `Biedra atbilde ${RUN}` }), page, "comment");
  const dialog = page.getByRole("dialog", { name: "Dzēst atbildi?" });
  await expect(dialog.getByText("Administratori to redzēs, ja par to ir ziņojums.")).toBeVisible();
  await dialog.getByRole("button", { name: "Dzēst atbildi" }).click();
  await expect(page.getByText(`Biedra atbilde ${RUN}`)).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "0 atbildes" })).toBeVisible();

  const rows = await query("select deleted_at is not null as gone, deleted_by from comments where id = $1", [fx.memberComment]);
  expect(rows[0]).toEqual({ gone: true, deleted_by: fx.ids.admin });
  await close();
});

test("administrators noņem ziņoto tēmu no /admin", async ({ browser }) => {
  const { page, close } = await open(browser, "admin");
  await page.goto("/admin");
  const item = page.getByRole("listitem").filter({ hasText: `Ziņotā tēma ${RUN}` });
  await expect(item).toBeVisible();
  await item.getByRole("button", { name: "Dzēst tēmu" }).click();
  await item.getByRole("button", { name: "Jā, dzēst tēmu" }).click();
  await expect(item).toHaveCount(0);

  const post = await query("select deleted_at is not null as gone, deleted_by from posts where id = $1", [fx.reportedTopic]);
  expect(post[0]).toEqual({ gone: true, deleted_by: fx.ids.admin });
  const report = await query("select status, handled_by from reports where id = $1", [fx.reportId]);
  expect(report[0]).toEqual({ status: "resolved", handled_by: fx.ids.admin });

  // Izdzēsto tēmu forumā neredz arī administrators.
  await page.goto(FORUM);
  await expect(page.getByText(`Kapteiņa tēma ${RUN}`)).toBeVisible();
  await expect(page.getByText(`Ziņotā tēma ${RUN}`)).toHaveCount(0);
  await close();

  const member = await open(browser, "member");
  const res = await member.page.goto(topicUrl(fx.reportedTopic));
  expect(res?.status()).toBe(404);
  await member.close();
});
