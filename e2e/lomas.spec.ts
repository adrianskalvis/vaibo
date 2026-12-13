import { expect, test, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { connectDb } from "../scripts/demo/env";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG K: lomu gājiens. Viesis, biedrs, kapteinis (grupas administrators), globālais administrators.
// Katra lapa 390 un 1440 px: nav 500, nav Next kļūdu loga, nav konsoles kļūdu, nav horizontālas ritjoslas,
// un katra loma redz tikai to, kas tai pienākas.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const NAMES = { member: `e2e-lb${RUN}`, captain: `e2e-lk${RUN}`, admin: `e2e-la${RUN}` } as const;
const OWN_CLUB_NAME = `e2e grupa lk${RUN.slice(-6)}`;
const PUBLIC_DEMO = "discord-botu-darbnica";
const PRIVATE_DEMO = "robotikas-pulcins";
const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const OVERLAY = "[data-nextjs-dialog-content], [data-nextjs-error-overlay-nav]";
const LOCKED_TEXT = "Saturu redz tikai biedri.";
const NEW_EVENT = "Jauns pasākums";

type Role = "guest" | "member" | "captain" | "admin";
type ClubKey = "public" | "private" | "own" | "main";
interface ClubFixture {
  slug: string;
  eventId: string;
}
// Forums kopš punkta 29 ir tikai galvenajā grupā. Kapteiņa tēma ar viņa grupas birku.
interface TopicFixture {
  postId: string;
  postTitle: string;
}
let topic: TopicFixture = { postId: "", postTitle: "" };
const MAIN_FORUM = "/g/vaibo/forums";

const states: Partial<Record<Exclude<Role, "guest">, Awaited<ReturnType<BrowserContext["storageState"]>>>> = {};
const clubs: Partial<Record<ClubKey, ClubFixture>> = {};
let adminId = "";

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

async function demoClub(slug: string): Promise<ClubFixture> {
  const db = await connectDb();
  try {
    const event = await db.query("select e.id from events e join clubs c on c.id = e.club_id where c.slug = $1 limit 1", [slug]);
    if (!event.rows[0]) throw new Error(`${slug}: demo datos nav pasākuma`);
    return { slug, eventId: event.rows[0].id };
  } finally {
    await db.end();
  }
}

// Kapteiņa grupai pasākumu un galvenajā forumā tēmu ar grupas birku ieliek tieši datubāzē, lai detaļu lapām ir ko rādīt.
async function seedOwnClub(slug: string, captain: string): Promise<ClubFixture> {
  const db = await connectDb();
  try {
    const club = await db.query("select c.id, p.id as author from clubs c, profiles p where c.slug = $1 and p.username = $2", [slug, captain]);
    const { id, author } = club.rows[0];
    const postTitle = `Tēma ${slug}`;
    // v13: tēmai vismaz 10 zīmes tekstā un 1 līdz 3 birkas (posts_body_text, posts_tags_allowed).
    const post = await db.query(
      "insert into posts (club_id, author_id, title, body, tags) select c.id, $1, $2, 'Tēmas teksts testam', '{pārējais}' from clubs c where c.is_main returning id",
      [author, postTitle],
    );
    await db.query("insert into post_club_tags (post_id, tag_id, created_by) select $1, t.id, $2 from club_tags t where t.club_id = $3 limit 1", [
      post.rows[0].id,
      author,
      id,
    ]);
    topic = { postId: post.rows[0].id, postTitle };
    const event = await db.query(
      "insert into events (club_id, title, location, starts_at, seats, created_by) values ($1, 'Pasākums', 'Rīga', now() + interval '7 days', 5, $2) returning id",
      [id, author],
    );
    return { slug, eventId: event.rows[0].id };
  } finally {
    await db.end();
  }
}

async function setGlobalAdmin(username: string, value: boolean): Promise<string> {
  const db = await connectDb();
  try {
    const res = await db.query("update profiles set is_global_admin = $2 where username = $1 returning id", [username, value]);
    return res.rows[0]?.id ?? "";
  } finally {
    await db.end();
  }
}

async function privateMembership(usernames: string[]): Promise<number> {
  const db = await connectDb();
  try {
    const res = await db.query(
      "select count(*)::int as n from club_members m join clubs c on c.id = m.club_id join profiles p on p.id = m.user_id where c.slug = $1 and p.username = any($2)",
      [PRIVATE_DEMO, usernames],
    );
    return res.rows[0].n;
  } finally {
    await db.end();
  }
}

test.afterAll(async () => {
  if (adminId) await setGlobalAdmin(NAMES.admin, false);
  await cleanupTestUsers();
});

test("lomas: lietotāji, kapteiņa grupa un globālais administrators", async ({ browser }) => {
  test.setTimeout(120_000);
  for (const role of ["member", "captain", "admin"] as const) {
    const context = await browser.newContext({ viewport: DESKTOP });
    const page = await context.newPage();
    await signIn(page, NAMES[role]);
    if (role === "captain") {
      await page.goto("/jauna-grupa");
      await page.getByLabel("Nosaukums").fill(OWN_CLUB_NAME);
      await page.getByRole("button", { name: "Izveidot grupu" }).click();
      await page.waitForURL(/\/g\/e2e-grupa-[^/]+\/cats$/);
      const slug = new URL(page.url()).pathname.split("/")[2];
      clubs.own = await seedOwnClub(slug, NAMES.captain);
    }
    states[role] = await context.storageState();
    await context.close();
  }
  adminId = await setGlobalAdmin(NAMES.admin, true);
  expect(adminId).not.toBe("");
  clubs.public = await demoClub(PUBLIC_DEMO);
  clubs.private = await demoClub(PRIVATE_DEMO);
  // Privātā demo grupa ir svešā visām trim lomām, citādi pārbaude "saturs paslēpts" nav jēgpilna.
  expect(await privateMembership(Object.values(NAMES))).toBe(0);
});

interface Visit {
  path: string;
  club?: ClubKey;
  kind?: "chat" | "forum" | "oldForum" | "topic" | "events" | "event";
}

function visits(): Visit[] {
  const pages: Visit[] = ["/", "/atklat", "/ienakt", "/balvas", "/mani-pasakumi", "/vaibo-plus", "/compilo", "/admin", "/jauna-grupa", `/u/${NAMES.captain}`].map(
    (path) => ({ path }),
  );
  for (const key of ["public", "private", "own"] as const) {
    const c = clubs[key]!;
    pages.push(
      { path: `/g/${c.slug}/cats`, club: key, kind: "chat" },
      // Vecā grupas foruma adrese ved uz galveno forumu (pārbauda checkRole).
      { path: `/g/${c.slug}/forums`, club: key, kind: "oldForum" },
      { path: `/g/${c.slug}/pasakumi`, club: key, kind: "events" },
      { path: `/g/${c.slug}/pasakumi/${c.eventId}`, club: key, kind: "event" },
    );
  }
  pages.push({ path: MAIN_FORUM, club: "main", kind: "forum" }, { path: `${MAIN_FORUM}/${topic.postId}`, club: "main", kind: "topic" });
  return pages;
}

function canReadClub(role: Role, club: ClubKey): boolean {
  if (club !== "private") return true;
  return role === "admin";
}

function seesNewEvent(role: Role, club: ClubKey): boolean {
  return role === "admin" || (role === "captain" && club === "own");
}

// Horizontālā ritjosla: dokuments vai kāds <main>, kas ritina pats (lietotnes rāmis ir overflow-hidden).
async function overflow(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    const doc = document.documentElement;
    if (doc.scrollWidth > window.innerWidth) out.push(`document ${doc.scrollWidth} > ${window.innerWidth}`);
    for (const el of Array.from(document.querySelectorAll("main"))) {
      if (el.scrollWidth > el.clientWidth + 1) out.push(`main ${el.scrollWidth} > ${el.clientWidth}`);
    }
    return out;
  });
}

async function checkWidth(page: Page, label: string, status = 200): Promise<void> {
  // Izstrādes kļūdu logu ar DEV_MEASURE (skat. zemāk) 404 lapā neskaita, to pārbauda konsoles filtrs.
  if (status !== 404) expect.soft(await page.locator(OVERLAY).count(), `${label}: Next kļūdu logs`).toBe(0);
  expect.soft(await overflow(page), `${label}: horizontāla ritjosla`).toEqual([]);
}

async function checkRole(page: Page, role: Role, v: Visit, status: number, label: string): Promise<void> {
  const isAdmin = role === "admin";
  if (v.path === "/admin") {
    expect.soft(status, `${label}: /admin statuss`).toBe(isAdmin ? 200 : 404);
    expect.soft(await page.getByRole("heading", { name: "Administrēšana" }).count(), `${label}: admin saturs`).toBe(isAdmin ? 1 : 0);
    return;
  }
  if (v.path === "/jauna-grupa" && role === "guest") {
    expect.soft(new URL(page.url()).pathname, `${label}: viesis netiek uz ienākšanu`).toBe("/ienakt");
    return;
  }
  if (role === "guest" && ["/mani-pasakumi", `/u/${NAMES.captain}`].includes(v.path)) {
    await expect.soft(page.getByRole("link", { name: "Ienākt" }).first(), `${label}: viesim nav ienākšanas saites`).toBeVisible();
  }
  if (!v.club) return;
  if (v.kind === "oldForum") {
    expect.soft(new URL(page.url()).pathname, `${label}: vecais forums ved uz galveno`).toBe(MAIN_FORUM);
    return;
  }

  const readable = canReadClub(role, v.club);
  const locked = page.getByText(LOCKED_TEXT);
  if (readable) await expect.soft(locked, `${label}: grupa slēgta, lai gan drīkst lasīt`).toHaveCount(0);
  else await expect.soft(locked, `${label}: privātās grupas saturs nav paslēpts`).toBeVisible();
  if (v.kind === "topic") {
    const title = page.getByRole("heading", { name: topic.postTitle });
    await expect.soft(title, `${label}: tēmas virsraksts`).toHaveCount(readable ? 1 : 0);
  }
  if (v.kind === "events" && readable) {
    await expect.soft(page.getByRole("button", { name: NEW_EVENT }), `${label}: poga "${NEW_EVENT}"`).toHaveCount(seesNewEvent(role, v.club) ? 1 : 0);
  }
  if (role === "guest") {
    await expect.soft(page.getByRole("textbox", { name: /^Ziņa kanālā / }), `${label}: viesim ir rakstīšanas lauks`).toHaveCount(0);
  }
  // Cikls 21: jaunās čata pogas (emoji, GIF, fails) ir tikai biedram. Šeit biedrs ir tikai kapteinis savā grupā.
  if (v.kind === "chat" && readable) {
    const writes = role === "captain" && v.club === "own";
    for (const name of ["Ielikt emoji", "Sūtīt GIF", "Pievienot failu"]) {
      await expect.soft(page.getByRole("button", { name, exact: true }), `${label}: poga "${name}"`).toHaveCount(writes ? 1 : 0);
    }
  }
  // Galvenā foruma tēmu dzēš autors (kapteinis) un globālais administrators (punkts 29). Grupas kapteiņa tiesību forumā nav.
  if (v.kind === "topic" && readable) {
    const canDelete = role === "admin" || role === "captain";
    // Dzēšana ir tēmas izvēlnē ar trim punktiem (punkts 26). Viesim izvēlnes nav.
    const menuButton = page.getByRole("button", { name: "Tēmas darbības" });
    let deleteItems = 0;
    if ((await menuButton.count()) > 0) {
      await menuButton.click();
      // Datorā "menu", telefonā logs no apakšas ar pogām.
      const menu = page.getByRole("menu", { name: "Tēmas darbības" }).or(page.getByRole("dialog", { name: "Tēmas darbības" }));
      await menu.waitFor();
      const item = { name: /^(Dzēst|Noņemt tēmu)$/ };
      deleteItems = await menu.getByRole("menuitem", item).or(menu.getByRole("button", item)).count();
      await page.keyboard.press("Escape");
    }
    expect.soft(deleteItems, `${label}: tēmas dzēšana izvēlnē`).toBe(canDelete ? 1 : 0);
  }
}

async function checkNewFeatures(page: Page, role: Role, v: Visit, label: string): Promise<void> {
  // Profila bildi maina tikai profila īpašnieks.
  if (v.path === `/u/${NAMES.captain}`) {
    await expect.soft(page.getByRole("button", { name: "Mainīt profila bildi" }), `${label}: profila bildes poga`).toHaveCount(role === "captain" ? 1 : 0);
  }
  // Compilo: viesis palaiž kodu, saglabā tikai ienācis lietotājs (punkts 31).
  if (v.path === "/compilo") {
    await expect.soft(page.getByRole("button", { name: "Palaist" }), `${label}: "Palaist"`).toHaveCount(1);
    await expect.soft(page.getByRole("button", { name: "Saglabāt" }), `${label}: "Saglabāt"`).toHaveCount(role === "guest" ? 0 : 1);
    await expect.soft(page.getByRole("link", { name: "Ienāc, lai saglabātu" }), `${label}: ienākšanas saite`).toHaveCount(role === "guest" ? 1 : 0);
  }
  // Grupu secību kārto tikai ienācis lietotājs (rail_layouts ir lietotāja rinda).
  if (v.path === "/atklat") {
    await expect.soft(page.getByRole("button", { name: "Kārtot grupas" }), `${label}: "Kārtot grupas"`).toHaveCount(role === "guest" ? 0 : 1);
  }
}

const EXPECTED_404 = /Failed to load resource: the server responded with a status of 404/;
// React 19 izstrādes režīmā mēra komponentu laiku ar performance.measure. Lapai ar notFound() tas reizēm
// krīt ar negatīvu laiku (cikls 21, viesis /admin). Produkcijas būvē šīs mērīšanas nav.
const DEV_MEASURE = /Failed to execute 'measure' on 'Performance'.*negative time stamp/;

async function walk(browser: Browser, role: Role): Promise<void> {
  const context = await browser.newContext({ viewport: MOBILE, storageState: role === "guest" ? undefined : states[role] });
  const page = await context.newPage();
  let errors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

  for (const v of visits()) {
    errors = [];
    await page.setViewportSize(MOBILE);
    const res = await page.goto(v.path, { waitUntil: "load" });
    const status = res?.status() ?? 0;
    const label = `${role} ${v.path}`;
    expect.soft(status, `${label}: HTTP statuss`).toBeLessThan(500);
    await page.waitForLoadState("networkidle").catch(() => undefined);
    await checkWidth(page, `${label} 390`, status);
    await checkRole(page, role, v, status, `${label} 390`);
    await page.setViewportSize(DESKTOP);
    await page.waitForTimeout(150);
    await checkWidth(page, `${label} 1440`, status);
    await checkNewFeatures(page, role, v, `${label} 1440`);
    // Globālais administrators redz "Administrēšana" saiti grupu joslā, pārējie ne.
    if (v.path === "/atklat") {
      await expect.soft(page.locator('a[href="/admin"]:visible'), `${label}: admin saite joslā`).toHaveCount(role === "admin" ? 1 : 0);
    }
    const real = errors.filter((e) => !(status === 404 && (EXPECTED_404.test(e) || DEV_MEASURE.test(e))));
    expect.soft(real, `${label}: konsoles kļūdas`).toEqual([]);
  }
  await context.close();
}

for (const role of ["guest", "member", "captain", "admin"] as const) {
  test(`lomu gājiens: ${role}`, async ({ browser }) => {
    test.setTimeout(150_000);
    await walk(browser, role);
  });
}
