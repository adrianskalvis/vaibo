import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 25: profila kartīte trīs soļos un sava profila labošana ar priekšskatījumu.
// 1. klikšķis uz vārda čatā, biedru sarakstā un forumā atver mazo kartīti pie klikšķa vietas,
// 2. klikšķis uz bildes kartītē atver vidējo logu līdz 720 px, 3. "Atvērt profilu" atver /u/[segvārds].
test.describe.configure({ mode: "serial" });

const username = `e2e-pk${Date.now().toString(36)}`;
const SHOTS = "docs/screens/profila-kartite";
const bio = `Taisu spēles Godot ${Date.now().toString(36)}`;

test.afterAll(async () => {
  await cleanupTestUsers();
});

async function signIn(page: Page): Promise<void> {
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

// Pirmais cita lietotāja vārds čata ziņās (demo čatā vienmēr ir citu ziņas).
async function otherChatAuthor(page: Page): Promise<string> {
  const link = page.locator("main [data-user-link]").filter({ hasNotText: username }).filter({ hasText: /\S/ }).first();
  await expect(link).toBeVisible();
  return (await link.getAttribute("data-user-link")) ?? "";
}

test("profila kartīte: kartīte, vidējais logs, pilnā lapa un labošana", async ({ page }) => {
  // Hidratācijas un citas lapas kļūdas (13.12. datums "Vaibo kopš" serverī un pārlūkā bija atšķirīgs).
  const pageErrors: string[] = [];
  page.on("pageerror", (e) => pageErrors.push(e.message.slice(0, 200)));
  await signIn(page);
  const chatUrl = page.url();
  const other = await otherChatAuthor(page);
  const card = page.getByRole("dialog", { name: `${other} profila kartīte` });

  await test.step("1. solis čatā: klikšķis uz vārda atver kartīti pie vārda, Esc aizver", async () => {
    const name = page.locator("main").getByRole("link", { name: other, exact: true }).first();
    await name.click();
    await expect(card).toBeVisible();
    await expect(card.getByText("Tiešsaistē").or(card.getByText("Nav tiešsaistē"))).toBeVisible();
    await expect(card.getByText(/\. līmenis$/)).toBeVisible();
    await expect(card.getByText(/^(Biedrs|Kapteinis)$/)).toBeVisible();
    await expect(card.getByRole("link", { name: "Atvērt profilu" })).toBeVisible();
    await expect(card.getByRole("button", { name: /Rakstīt/ })).toBeVisible();
    await expect(card.getByRole("button", { name: /Ziņot/ })).toBeVisible();
    // Kartīte stāv pie vārda, nevis ekrāna vidū.
    const [nameBox, cardBox] = [await name.boundingBox(), await card.boundingBox()];
    expect(Math.abs((cardBox?.y ?? 0) - (nameBox?.y ?? 0))).toBeLessThan(420);
    expect(cardBox?.width).toBe(320);
    expect(page.url()).toBe(chatUrl);
    await page.screenshot({ path: `${SHOTS}/kartite-cats-1440.png` });
    await page.keyboard.press("Escape");
    await expect(card).toBeHidden();
  });

  await test.step("1. solis biedru sarakstā: klikšķis ārpusē aizver", async () => {
    const members = page.getByRole("complementary", { name: "Biedri" });
    await members.getByRole("link", { name: other, exact: true }).click();
    await expect(card).toBeVisible();
    await page.mouse.click(700, 60);
    await expect(card).toBeHidden();
  });

  await test.step("draugu pieprasījums tieši no kartītes", async () => {
    await page.locator("main").getByRole("link", { name: other, exact: true }).first().click();
    const add = card.getByRole("button", { name: "Pievienot draugu" });
    if (await add.isVisible()) {
      await add.click();
      await expect(card.getByText("Pieprasījums nosūtīts")).toBeVisible();
    }
  });

  const detail = page.getByRole("dialog", { name: other, exact: true });
  await test.step("2. solis: klikšķis uz bildes atver vidējo logu līdz 720 px", async () => {
    await card.getByRole("button", { name: `Atvērt ${other} profila logu` }).click();
    await expect(card).toBeHidden();
    await expect(detail).toBeVisible();
    await expect(detail.getByRole("img", { name: new RegExp(`^${other} vāks ar`) })).toBeVisible();
    for (const heading of ["Projekti", "Spēles"]) await expect(detail.getByRole("heading", { name: heading })).toBeVisible();
    await expect(detail.getByRole("heading", { name: /^Draugi \(\d+\)$/ })).toBeVisible();
    const box = await detail.boundingBox();
    expect(box?.width).toBeLessThanOrEqual(720);
    expect(box?.width).toBeGreaterThan(600);
    await page.screenshot({ path: `${SHOTS}/logs-1440.png` });
  });

  await test.step("3. solis: Atvērt profilu ved uz pilno lapu", async () => {
    await detail.getByRole("link", { name: "Atvērt profilu" }).click();
    await page.waitForURL(new RegExp(`/u/${other}$`));
    await expect(detail).toBeHidden();
    await expect(page.getByRole("heading", { name: other, level: 2 })).toBeVisible();
  });

  await test.step("forumā autora vārds atver kartīti", async () => {
    // Galvenais forums ar demo tēmām (punkts 29), tāpat kā emoji.spec.ts.
    await page.goto("/g/vaibo/forums");
    await page.locator('a[href^="/g/vaibo/forums/"]').first().click();
    await page.waitForURL(/\/forums\/[0-9a-f-]{36}$/);
    const author = page.locator("article [data-user-link]").filter({ hasText: /\S/ }).first();
    const authorName = (await author.getAttribute("data-user-link")) ?? "";
    await author.click();
    await expect(page.getByRole("dialog", { name: `${authorName} profila kartīte` })).toBeVisible();
    await page.keyboard.press("Escape");
  });

  await test.step("labošana: apraksts parādās priekšskatījumā uzreiz, Telefons ir 390 px rāmis", async () => {
    await page.goto(`/u/${username}`);
    await page.getByRole("link", { name: "Labot profilu" }).click();
    await page.waitForURL(/\/profils$/);
    await expect(page.getByRole("heading", { name: "Profila labošana" })).toBeVisible();
    const preview = page.getByRole("region", { name: "Priekšskatījums" });
    await page.getByLabel(/^Par sevi/).fill(bio);
    // Priekšskatījums mainās pirms saglabāšanas: kartītē un logā.
    await expect(preview.getByText(bio)).toHaveCount(2);
    await expect(page.locator('[data-preview="dators"]')).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/labosana-dators-1440.png` });

    await page.getByRole("button", { name: "Telefons" }).click();
    await expect(page.getByRole("button", { name: "Telefons" })).toHaveAttribute("aria-pressed", "true");
    const frame = page.locator('[data-preview="telefons"]');
    await expect(frame).toBeVisible();
    expect((await frame.boundingBox())?.width).toBe(390);
    await page.screenshot({ path: `${SHOTS}/labosana-telefons-1440.png` });

    await page.getByRole("button", { name: "Saglabāt aprakstu" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saglabāts." })).toBeVisible();
  });

  await test.step("savā kartītē ir jaunais apraksts un poga Labot profilu", async () => {
    await page.getByRole("link", { name: "Gatavs" }).click();
    await page.waitForURL(new RegExp(`/u/${username}$`));
    await page.goto(chatUrl);
    await page.getByRole("textbox", { name: /^Ziņa kanālā / }).fill(`sveiki no ${username}`);
    await page.keyboard.press("Enter");
    await page.locator("main").getByRole("link", { name: username, exact: true }).last().click();
    const mine = page.getByRole("dialog", { name: `${username} profila kartīte` });
    await expect(mine.getByText(bio)).toBeVisible();
    await expect(mine.getByRole("link", { name: "Labot profilu" })).toBeVisible();
    await page.keyboard.press("Escape");
  });

  expect(pageErrors).toEqual([]);
});

test("telefonā kartīte un logs iebrauc no apakšas", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  const page = await context.newPage();
  const phoneUser = `${username}t`;
  await page.goto("/dev-login");
  await page.getByLabel("Segvārds").fill(phoneUser);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.getByRole("button", { name: "Web" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
  await page.getByRole("button", { name: "Pielīmēt" }).click();
  await page.waitForURL(/\/g\/[^/]+\/cats$/);
  const chat = page.url();

  const link = page.locator("main [data-user-link]").filter({ hasNotText: phoneUser }).filter({ hasText: /\S/ }).first();
  const other = (await link.getAttribute("data-user-link")) ?? "";
  await link.click();
  const sheet = page.getByRole("dialog", { name: other, exact: true });
  await expect(sheet).toBeVisible();
  const box = await sheet.boundingBox();
  // Logs no apakšas: apakšmala pie ekrāna apakšas, pilnā platumā.
  expect(Math.round((box?.y ?? 0) + (box?.height ?? 0))).toBeGreaterThanOrEqual(830);
  expect(box?.width).toBe(390);
  await expect(sheet.getByRole("link", { name: "Atvērt profilu" })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/kartite-390.png` });

  await sheet.getByRole("button", { name: `Atvērt ${other} profila logu` }).click();
  // Kartītes logs aizveras un tā vietā iebrauc vidējais logs ar to pašu virsrakstu.
  const detail = page.getByRole("dialog", { name: other, exact: true }).filter({ has: page.getByRole("heading", { name: "Spēles" }) });
  await expect(detail).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(detail.getByRole("link", { name: "Atvērt profilu" })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/logs-390.png` });
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // Telefonā slēdža nav: priekšskatījums tik un tā ir ekrāna platumā. Apakšējā josla redaktoru neaizsedz.
  await page.goto("/profils");
  await expect(page.getByRole("button", { name: "Telefons" })).toBeHidden();
  await expect(page.locator('[data-preview="dators"]')).toBeVisible();
  await expect(page.getByRole("button", { name: "Saglabāt vāku" })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/labosana-390.png`, fullPage: true });

  // Gaišais režīms: tēma nāk no sīkdatnes "theme" (app/layout.tsx).
  await context.addCookies([{ name: "theme", value: "light", url: "http://localhost:3000" }]);
  await page.reload();
  await page.screenshot({ path: `${SHOTS}/labosana-gaiss-390.png`, fullPage: true });
  await page.goto(chat);
  const lightLink = page.locator("main [data-user-link]").filter({ hasNotText: phoneUser }).filter({ hasText: /\S/ }).first();
  await lightLink.click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Atvērt profilu" })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/kartite-gaiss-390.png` });
  await context.close();
});
