import { expect, test, type Locator, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 26: ziņas izvēlne ar trim punktiem. Labo, piesprauž, saglabā sev, pārsūta, atzīmē vairākas.
// Tiesības (svešs saglabāto saraksts, piespraušana kā biedrs, privātas grupas ziņa ārpus grupas) pārbauda
// supabase/test.sql testi 173 līdz 177 un scripts/attack/cases-menu.ts.
const RUN = Date.now().toString(36);
const username = `e2e-m${RUN}`;
const CLUB_NAME = `e2e grupa zm${RUN.slice(-6)}`;
const FIRST = `Pirmā ziņa ${RUN}`;
const SECOND = `Otrā ziņa ${RUN}`;
const EDITED = `Labota ziņa ${RUN}`;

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

function row(page: Page, text: string): Locator {
  return page.locator('[id^="zina-"]').filter({ hasText: text }).last();
}

async function openMenu(page: Page, text: string): Promise<Locator> {
  const r = row(page, text);
  await r.hover();
  await r.getByRole("button", { name: "Vairāk darbību" }).click();
  const menu = page.getByRole("menu", { name: "Ziņas darbības" });
  await expect(menu).toBeVisible();
  return menu;
}

test("ziņas izvēlne: labo, piesprauž, saglabā sev, pārsūta un atzīmē vairākas", async ({ page }) => {
  test.setTimeout(120_000);
  await signIn(page);
  const mainChat = new URL(page.url()).pathname;

  await page.goto("/jauna-grupa");
  await page.getByLabel("Nosaukums").fill(CLUB_NAME);
  await page.getByRole("button", { name: "Izveidot grupu" }).click();
  await page.waitForURL(/\/g\/e2e-grupa-[^/]+\/cats$/);
  const clubChat = new URL(page.url()).pathname;
  const box = page.getByRole("textbox", { name: /^Ziņa kanālā / });

  await test.step("nosūta 2 ziņas", async () => {
    for (const text of [FIRST, SECOND]) {
      await box.fill(text);
      await box.press("Enter");
      await expect(row(page, text)).toBeVisible();
    }
  });

  await test.step("izvēlnē ir visas darbības, Esc aizver", async () => {
    const menu = await openMenu(page, FIRST);
    for (const name of ["Atbildēt", "Pārsūtīt", "Kopēt tekstu", "Kopēt saiti", "Saglabāt sev", "Atzīmēt vairākas", "Piespraust visiem", "Labot", "Dzēst"]) {
      await expect(menu.getByRole("menuitem", { name, exact: true })).toBeVisible();
    }
    await expect(menu.getByRole("menuitem").first()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
  });

  await test.step("labo savu ziņu", async () => {
    const menu = await openMenu(page, SECOND);
    await menu.getByRole("menuitem", { name: "Labot" }).click();
    const edit = page.getByLabel("Labot ziņu");
    await edit.fill(EDITED);
    await edit.press("Enter");
    await expect(row(page, EDITED)).toContainText("(labots)");
    await page.reload();
    await expect(row(page, EDITED)).toContainText("(labots)");
  });

  await test.step("piesprauž visiem, josla un saraksts rāda ziņu", async () => {
    const menu = await openMenu(page, FIRST);
    await menu.getByRole("menuitem", { name: "Piespraust visiem" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Piesprausts visiem." })).toBeVisible();
    await page.reload();
    const bar = page.getByRole("button", { name: /Piespraustās: 1/ });
    await expect(bar).toBeVisible();
    await bar.click();
    const sheet = page.getByRole("dialog", { name: "Piespraustās ziņas: 1" });
    await expect(sheet.getByText(FIRST)).toBeVisible();
    await page.keyboard.press("Escape");
  });

  await test.step("saglabā sev un atrod lapā Saglabātās", async () => {
    const menu = await openMenu(page, FIRST);
    await menu.getByRole("menuitem", { name: "Saglabāt sev" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Saglabāts" })).toBeVisible();
    await page.goto("/saglabatas");
    const list = page.getByRole("list", { name: "Saglabātie ieraksti" });
    await expect(list.getByText(FIRST)).toBeVisible();
    await list.getByRole("link", { name: "Atvērt" }).first().click();
    await page.waitForURL(/\/cats\?z=/);
    await expect(row(page, FIRST)).toHaveClass(/ring-accent/);
  });

  await test.step("pārsūta ziņu uz galvenās grupas čatu", async () => {
    const menu = await openMenu(page, FIRST);
    await menu.getByRole("menuitem", { name: "Pārsūtīt" }).click();
    const sheet = page.getByRole("dialog", { name: "Pārsūtīt" });
    await sheet.getByRole("button", { name: /^Vaibo/ }).first().click();
    await expect(sheet.getByRole("status")).toContainText("Pārsūtīts uz Vaibo");
    await page.keyboard.press("Escape");
    await page.goto(mainChat);
    const forwarded = page.locator('[id^="zina-"]').filter({ hasText: `Pārsūtīts no ${username}` }).filter({ hasText: FIRST });
    await expect(forwarded).toBeVisible();
  });

  await test.step("atzīmē 2 ziņas un pārsūta tās kopā", async () => {
    await page.goto(clubChat);
    const menu = await openMenu(page, FIRST);
    await menu.getByRole("menuitem", { name: "Atzīmēt vairākas" }).click();
    await row(page, EDITED).click();
    const bar = page.getByRole("toolbar", { name: "Atzīmētās ziņas" });
    await expect(bar).toContainText("Atzīmētas 2");
    await bar.getByRole("button", { name: "Pārsūtīt" }).click();
    const sheet = page.getByRole("dialog", { name: "Pārsūtīt 2 ziņas" });
    await sheet.getByRole("button", { name: new RegExp(`^${CLUB_NAME}`) }).click();
    await expect(sheet.getByRole("status")).toContainText("Pārsūtīts");
    await page.keyboard.press("Escape");
    await expect(bar).toBeHidden();
    await expect(page.locator('[id^="zina-"]').filter({ hasText: "Pārsūtīts no" })).toHaveCount(2);
  });
});
