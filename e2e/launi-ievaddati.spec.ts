import { expect, test, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG K: ļauni ievaddati un lomu gājiens jaunajām daļām (punkti 24 līdz 27).
// "/" komandas un /help, profila kartīte un /profils priekšskatījums, ziņas izvēlne (pārsūtīt, saglabāt,
// piespraust, labot, dzēst), failu skatītājs. HTML no lietotāja ir teksts, skripts neizpildās,
// 390 px platumā nav horizontālas ritjoslas. Viesis un parasts biedrs neredz rakstīšanas darbības.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const OWNER = `e2e-li${RUN}`;
const MEMBER = `e2e-lj${RUN}`;
const CLUB_NAME = `e2e grupa li${RUN.slice(-6)}`;
const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };
const FORUM_DEMO = "/g/vtdt-web/forums";

const IMG = `<img src=x onerror=window.__xss=1> ${RUN}`;
const SCRIPT = `<script>window.__xss=2</script> ${RUN}`;
const JS_LINK = `javascript:window.__xss=3 [spied](javascript:window.__xss=4) ${RUN}`;
const LONG = `${RUN}${"x".repeat(5000)}`;
const RTL = `${RUN} rtl ‮gnp.exe`;
const ZERO_WIDTH = `${RUN} zw​‌‍⁠﻿zw`;
const EMOJI = `${RUN} ${"😀".repeat(200)}`;
const BIO = `<img src=x onerror=window.__xss=5> ${RUN}`;
const BIO_SCRIPT = `<script>window.__xss=6</script>`;
const BIO_CONTROL = `abc‮evil​ ${RUN}`;
const FILE_NAME = `<img src=x onerror=window.__xss=7>.txt`;
// cleanFileName (lib/files/inspect.ts) izmet < > un citas aizliegtās zīmes, pārējais paliek.
const FILE_SHOWN = "img src=x onerror=window.__xss=7.txt";

const states: Partial<Record<"owner" | "member", Awaited<ReturnType<BrowserContext["storageState"]>>>> = {};
let clubChat = "";

test.afterAll(async () => {
  await cleanupTestUsers();
});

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

// Katra lapa skatās, vai kāds no ievaddatiem nav kļuvis par kodu: karogs, alert logs, javascript: saite.
async function watch(page: Page): Promise<string[]> {
  const dialogs: string[] = [];
  page.on("dialog", (d) => {
    dialogs.push(d.message());
    void d.dismiss();
  });
  return dialogs;
}

async function assertInert(page: Page, dialogs: string[]): Promise<void> {
  expect(await page.evaluate(() => (window as unknown as { __xss?: unknown }).__xss)).toBeUndefined();
  expect(dialogs).toEqual([]);
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  await expect(page.locator('main script, [role="dialog"] script')).toHaveCount(0);
  await expect(page.locator('a[href^="javascript:" i]')).toHaveCount(0);
}

async function assertNoOverflow(page: Page, width: number): Promise<void> {
  const scrollWidth = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(scrollWidth).toBeLessThanOrEqual(width);
}

function row(page: Page, text: string): Locator {
  return page.locator('[id^="zina-"]').filter({ hasText: text }).last();
}

// Izvēlne aizveras pie jebkuras ritināšanas (MessageMenu.tsx). Saraksts ritinās gludi (pēc sūtīšanas un pēc
// hover, kas rindu ievelk redzamā vietā), tāpēc pirms klikšķa gaida, līdz ritināšana apstājas.
async function scrollIdle(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        let last = performance.now();
        const onScroll = () => (last = performance.now());
        document.addEventListener("scroll", onScroll, true);
        const tick = () => {
          if (performance.now() - last > 300) {
            document.removeEventListener("scroll", onScroll, true);
            resolve();
          } else requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
  );
}

async function openMenu(page: Page, text: string): Promise<Locator> {
  const r = row(page, text);
  // Datorā izvēlne pie pogas, telefonā logs no apakšas ar to pašu nosaukumu.
  const menu = page.getByRole("menu", { name: "Ziņas darbības" }).or(page.getByRole("dialog", { name: "Ziņas darbības" }));
  // Klikšķis pats ritina rindu redzamā vietā. Ja gludā ritināšana izvēlni aizver, mēģina vēlreiz pēc tās.
  await expect(async () => {
    await r.hover();
    await scrollIdle(page);
    await r.hover();
    await r.getByRole("button", { name: "Vairāk darbību" }).click();
    await expect(menu).toBeVisible({ timeout: 1_500 });
  }).toPass({ timeout: 15_000 });
  return menu;
}

async function newPage(browser: Browser, who: "owner" | "member" | "guest", viewport = DESKTOP): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport, storageState: who === "guest" ? undefined : states[who] });
  return { context, page: await context.newPage() };
}

test("ļauni ievaddati: čats, profils, izvēlne, faili un lomas", async ({ browser }) => {
  test.setTimeout(240_000);

  await test.step("2 lietotāji, kapteinis izveido publisku grupu, biedrs tajā ienāk", async () => {
    const owner = await newPage(browser, "guest");
    await signIn(owner.page, OWNER);
    await owner.page.goto("/jauna-grupa");
    await owner.page.getByLabel("Nosaukums").fill(CLUB_NAME);
    await owner.page.getByRole("button", { name: "Izveidot grupu" }).click();
    await owner.page.waitForURL(/\/g\/e2e-grupa-[^/]+\/cats$/);
    clubChat = new URL(owner.page.url()).pathname;
    states.owner = await owner.context.storageState();
    await owner.context.close();

    const member = await newPage(browser, "guest");
    await signIn(member.page, MEMBER);
    await member.page.goto(clubChat);
    await member.page.getByRole("button", { name: "Iekšā", exact: true }).first().click();
    await expect(member.page.getByRole("textbox", { name: /^Ziņa kanālā / })).toBeVisible();
    states.member = await member.context.storageState();
    await member.context.close();
  });

  const { context, page } = await newPage(browser, "owner");
  const dialogs = await watch(page);

  await test.step("čatā HTML, skripts, javascript:, 5000 zīmes, U+202E, nulles platuma zīmes un 200 emoji ir teksts", async () => {
    await page.goto(clubChat);
    const box = page.getByRole("textbox", { name: /^Ziņa kanālā / });
    for (const text of [IMG, SCRIPT, JS_LINK, RTL, ZERO_WIDTH, EMOJI]) {
      await box.fill(text);
      await box.press("Enter");
      await expect(row(page, text)).toBeVisible();
    }
    await expect(row(page, IMG)).toContainText("<img src=x onerror=window.__xss=1>");
    await expect(row(page, SCRIPT)).toContainText("<script>window.__xss=2</script>");
    await expect(row(page, JS_LINK).getByRole("link")).toHaveCount(0);

    // Lauks pieņem līdz 2000 zīmēm. Garāku tekstu vai nu apgriež, vai serveris atsaka ar saprotamu kļūdu.
    await box.fill(LONG);
    await box.press("Enter");
    const longRow = row(page, `${RUN}xxxxxxxxxx`);
    const tooLong = page.getByRole("alert").filter({ hasText: "Ziņa ir par garu" });
    await expect(longRow.or(tooLong)).toBeVisible();
    if (await longRow.isVisible()) {
      const length = await longRow.evaluate((el) => el.textContent?.match(/x+/)?.[0].length ?? 0);
      expect(length).toBeLessThanOrEqual(2000);
    } else {
      await box.fill("");
    }

    // "/" ar HTML nav komanda: izvēlne nerāda neko izpildāmu, ziņa aiziet kā teksts. /help atver logu, ziņu nesūta.
    const fakeCommand = `/<img src=x onerror=window.__xss=8> ${RUN}`;
    await box.fill(fakeCommand);
    await box.press("Enter");
    await expect(row(page, fakeCommand)).toContainText("<img src=x onerror=window.__xss=8>");
    await box.fill("/help");
    await box.press("Enter");
    const help = page.getByRole("dialog").filter({ hasText: "/so" }).first();
    await expect(help).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.locator('[id^="zina-"]').filter({ hasText: /^\/help$/ })).toHaveCount(0);

    await assertInert(page, dialogs);
  });

  await test.step("pārsūtīta ziņa, saglabātā un piespraustā ar HTML ir teksts", async () => {
    const forward = await openMenu(page, IMG);
    await forward.getByRole("menuitem", { name: "Pārsūtīt" }).click();
    const sheet = page.getByRole("dialog", { name: "Pārsūtīt" });
    await sheet.getByRole("button", { name: new RegExp(`^${CLUB_NAME}`) }).click();
    await expect(sheet.getByRole("status")).toContainText("Pārsūtīts");
    await page.keyboard.press("Escape");
    const forwarded = page.locator('[id^="zina-"]').filter({ hasText: `Pārsūtīts no ${OWNER}` }).filter({ hasText: IMG });
    await expect(forwarded).toBeVisible();

    const save = await openMenu(page, SCRIPT);
    await save.getByRole("menuitem", { name: "Saglabāt sev" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saglabāts" })).toBeVisible();

    const pin = await openMenu(page, SCRIPT);
    await pin.getByRole("menuitem", { name: "Piespraust visiem" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Piesprausts visiem." })).toBeVisible();
    await page.reload();
    const bar = page.getByRole("button", { name: /Piespraustās: 1/ });
    await expect(bar).toContainText("<script>window.__xss=2</script>");
    await bar.click();
    const pinned = page.getByRole("dialog", { name: "Piespraustās ziņas: 1" });
    await expect(pinned.getByText(SCRIPT)).toBeVisible();
    await page.keyboard.press("Escape");

    await page.goto("/saglabatas");
    const list = page.getByRole("list", { name: "Saglabātie ieraksti" });
    await expect(list.getByText(SCRIPT)).toBeVisible();
    await assertInert(page, dialogs);
  });

  await test.step("fails ar HTML nosaukumu: kartīte čatā un skatītāja virsraksts ir teksts", async () => {
    await page.goto(clubChat);
    await page.getByTestId("chat-file-input").setInputFiles({ name: FILE_NAME, mimeType: "text/plain", buffer: Buffer.from(`fails ${RUN}\n`) });
    await expect(page.getByTestId("attachment-draft")).toBeVisible();
    await page.getByRole("button", { name: "Sūtīt", exact: true }).click();
    const open = page.locator("ol").first().getByRole("button", { name: `Atvērt ${FILE_SHOWN}`, exact: true });
    await expect(open).toBeVisible();
    await open.click();
    const viewer = page.getByRole("dialog", { name: FILE_SHOWN });
    await expect(viewer.getByTestId("file-viewer")).toBeVisible();
    await expect(viewer.getByText(`fails ${RUN}`)).toBeVisible();
    await assertInert(page, dialogs);
    await page.keyboard.press("Escape");
  });

  await test.step("/profils apraksts ar HTML ir teksts priekšskatījumā, vadības zīmes atsaka", async () => {
    await page.goto("/profils");
    const field = page.getByLabel(/^Par sevi/);
    const preview = page.getByRole("region", { name: "Priekšskatījums" });
    await field.fill(BIO_SCRIPT);
    await expect(preview.getByText(BIO_SCRIPT)).toHaveCount(2);
    await field.fill(BIO_CONTROL);
    await expect(preview.getByText(BIO_CONTROL)).toHaveCount(2);
    await page.getByRole("button", { name: "Saglabāt aprakstu" }).click();
    await expect(page.getByRole("status").filter({ hasText: "neredzamas vadības zīmes" })).toBeVisible();
    await field.fill(BIO);
    await expect(preview.getByText(BIO)).toHaveCount(2);
    await page.getByRole("button", { name: "Saglabāt aprakstu" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saglabāts." })).toBeVisible();
    await assertInert(page, dialogs);
    await page.setViewportSize(MOBILE);
    await assertNoOverflow(page, MOBILE.width);
  });
  await context.close();

  for (const viewport of [DESKTOP, MOBILE]) {
    await test.step(`biedrs ${viewport.width} px: kartīte ar HTML aprakstu, izvēlnē nav piespraušanas un dzēšanas`, async () => {
      const member = await newPage(browser, "member", viewport);
      const memberDialogs = await watch(member.page);
      const p = member.page;
      await p.goto(clubChat);
      await expect(row(p, EMOJI)).toBeVisible();
      await assertNoOverflow(p, viewport.width);

      await scrollIdle(p);
      await p.locator('[id^="zina-"]').getByRole("link", { name: OWNER, exact: true }).first().click();
      const card = p.getByRole("dialog").filter({ hasText: BIO });
      await expect(card).toBeVisible();
      await assertNoOverflow(p, viewport.width);
      await p.keyboard.press("Escape");
      await expect(card).toBeHidden();

      if (viewport === DESKTOP) {
        await p.getByRole("complementary", { name: "Biedri" }).getByRole("link", { name: new RegExp(`^${OWNER}( |$)`) }).click();
        await expect(p.getByRole("dialog").filter({ hasText: BIO })).toBeVisible();
        await p.keyboard.press("Escape");
      }

      const menu = await openMenu(p, SCRIPT);
      const item = (name: string) => menu.getByRole(viewport === DESKTOP ? "menuitem" : "button", { name, exact: true });
      await expect(item("Saglabāt sev")).toBeVisible();
      await expect(item("Ziņot")).toBeVisible();
      for (const name of ["Piespraust visiem", "Atspraust", "Labot", "Dzēst", "Noņemt ziņu"]) await expect(item(name)).toHaveCount(0);
      await assertNoOverflow(p, viewport.width);
      await p.keyboard.press("Escape");

      await expect(p.getByRole("button", { name: /Piespraustās: 1/ })).toContainText("<script>window.__xss=2</script>");
      await assertInert(p, memberDialogs);
      await member.context.close();
    });
  }

  await test.step("biedrs foruma tēmā svešai tēmai neredz Labot un Noņemt tēmu", async () => {
    const member = await newPage(browser, "member");
    const p = member.page;
    await p.goto(FORUM_DEMO);
    await p.locator(`a[href^="${FORUM_DEMO}/"]`).first().click();
    await p.waitForURL(/\/forums\/[0-9a-f-]{36}$/);
    await p.getByRole("button", { name: "Tēmas darbības" }).click();
    const menu = p.getByRole("menu", { name: "Tēmas darbības" });
    await expect(menu.getByRole("menuitem", { name: "Saglabāt sev" })).toBeVisible();
    for (const name of ["Labot", "Dzēst", "Noņemt tēmu", "Piespraust visiem"]) await expect(menu.getByRole("menuitem", { name, exact: true })).toHaveCount(0);
    await member.context.close();
  });

  for (const viewport of [DESKTOP, MOBILE]) {
    await test.step(`viesis ${viewport.width} px: publiskā grupā nav izvēlnes ar rakstīšanas darbībām`, async () => {
      const guest = await newPage(browser, "guest", viewport);
      const guestDialogs = await watch(guest.page);
      const p = guest.page;
      await p.goto(FORUM_DEMO);
      await p.locator(`a[href^="${FORUM_DEMO}/"]`).first().click();
      await p.waitForURL(/\/forums\/[0-9a-f-]{36}$/);
      await expect(p.locator("article h1")).toBeVisible();
      await expect(p.getByRole("button", { name: /^(Tēmas darbības|Atbildes darbības|Vairāk darbību)$/ })).toHaveCount(0);
      for (const name of ["Saglabāt sev", "Piespraust visiem", "Labot", "Dzēst", "Noņemt tēmu"]) await expect(p.getByText(name, { exact: true })).toHaveCount(0);
      await assertNoOverflow(p, viewport.width);

      // Kapteiņa publiskās grupas čats ir biedriem (ChatChannel.tsx): viesis ziņas un darbību pogas neredz.
      await p.goto(clubChat);
      await expect(p.getByText("Čats ir grupas biedriem.")).toBeVisible();
      await expect(p.locator('[id^="zina-"]')).toHaveCount(0);
      await expect(p.getByRole("button", { name: "Vairāk darbību" })).toHaveCount(0);
      await assertInert(p, guestDialogs);
      await assertNoOverflow(p, viewport.width);
      await guest.context.close();
    });
  }
});
