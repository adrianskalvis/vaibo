// Dokumentācijas attēli 115 līdz 124 ziņas izvēlnei (docs/dokumentacijai/IZMAINAS.md 22. nodaļa, BACKLOG punkts 26).
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/menu-screens.ts
// Nelaist vienlaikus ar e2e: abi tīra testa lietotājus. Piespraušanu rāda savā testa grupā (e2e-grupa-*),
// jo demo grupās ekrānu lietotājs nav administrators. Tīrīšana izdzēš lietotāju, grupu un piespraudumus.
import { chromium, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../test-cleanup";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const USER = "ekrana-kapteinis";
const CLUB = "/g/vtdt-web";
const OWN_CLUB = "e2e grupa Spēļu vakars";
const SETTLE_MS = 800;

async function login(page: Page) {
  await page.goto(`${BASE}/dev-login`);
  await page.getByLabel("Segvārds").fill(USER);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.waitForURL(/\/(ienakt\/sakums|g\/|sakums)/);
  await page.waitForLoadState("networkidle");
  if (page.url().includes("sakums")) {
    await page.getByRole("heading", { name: /Kas tev patīk/ }).waitFor();
    await page.getByRole("button", { name: "Web" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
    await page.getByRole("button", { name: "Pielīmēt" }).click();
    await page.waitForURL(/\/g\//);
  }
  await page.goto(`${BASE}${CLUB}/cats`, { waitUntil: "networkidle" });
  const join = page.getByRole("button", { name: "Iekšā", exact: true });
  if (await join.first().isVisible()) {
    await join.first().click();
    await page.getByRole("textbox", { name: /^Ziņa kanālā / }).waitFor();
  }
}

async function shot(page: Page, n: number, name: string, width: number) {
  await page.waitForTimeout(SETTLE_MS);
  const file = `${OUT}/${n}-${name}-${width}.png`;
  await page.screenshot({ path: file });
  console.log("ok", file);
}

// Pēdējā citas personas ziņa ar tekstu: izvēlne bez "Labot", ar "Ziņot".
async function openMenuOnLast(page: Page, phone: boolean) {
  const row = page.locator('[id^="zina-"]').filter({ hasNotText: "Ziņa izdzēsta." }).filter({ has: page.locator("time") }).last();
  await row.scrollIntoViewIfNeeded();
  // Telefonā josla atveras pēc pieskāriena ziņai (ne saitei vai pogai), tāpēc pieskaras laikam.
  if (phone) {
    await page.getByRole("dialog").waitFor({ state: "detached" }).catch(() => undefined);
    if (!(await row.getByRole("button", { name: "Vairāk darbību" }).isVisible())) await row.locator("time").first().tap();
  }
  else await row.hover();
  await row.getByRole("button", { name: "Vairāk darbību" }).click();
}

async function run() {
  const browser = await chromium.launch();
  let ownChat: string | null = null;
  try {
    for (const [i, width] of [390, 1440].entries()) {
      const phone = width < 600;
      const context = await browser.newContext({
        viewport: { width, height: phone ? 844 : 900 },
        locale: "lv-LV",
        timezoneId: "Europe/Riga",
        reducedMotion: "reduce",
        hasTouch: phone,
        isMobile: phone,
      });
      await context.addCookies([{ name: "theme", value: "dark", url: BASE }]);
      const page = await context.newPage();
      await login(page);

      await openMenuOnLast(page, phone);
      await page.getByRole(phone ? "dialog" : "menu", { name: "Ziņas darbības" }).waitFor();
      await shot(page, 115 + i, "zinas-izvelne", width);

      const save = page.getByRole(phone ? "button" : "menuitem", { name: "Saglabāt sev" });
      if (await save.isVisible()) await save.click();
      else await page.keyboard.press("Escape");

      await openMenuOnLast(page, phone);
      await page.getByRole(phone ? "button" : "menuitem", { name: "Pārsūtīt" }).click();
      await page.getByRole("dialog", { name: "Pārsūtīt" }).getByRole("list", { name: "Kanāli" }).waitFor();
      await shot(page, 117 + i, "parsutit", width);
      await page.keyboard.press("Escape");

      if (!ownChat) {
        await page.goto(`${BASE}/jauna-grupa`);
        await page.getByLabel("Nosaukums").fill(OWN_CLUB);
        await page.getByRole("button", { name: "Izveidot grupu" }).click();
        await page.waitForURL(/\/g\/e2e-grupa-[^/]+\/cats$/);
        ownChat = new URL(page.url()).pathname;
        const box = page.getByRole("textbox", { name: /^Ziņa kanālā / });
        for (const text of ["Piektdien 18:00 spēļu vakars datorklasē. Ņemiet līdzi austiņas.", "Kurš atnesīs pagarinātāju?"]) {
          await box.fill(text);
          await box.press("Enter");
          await page.locator('[id^="zina-"]').filter({ hasText: text }).waitFor();
        }
        const pinRow = page.locator('[id^="zina-"]').filter({ hasText: "spēļu vakars" });
        if (phone) await pinRow.locator("time").first().tap();
        else await pinRow.hover();
        await pinRow.getByRole("button", { name: "Vairāk darbību" }).click();
        await page.getByRole(phone ? "button" : "menuitem", { name: "Piespraust visiem" }).click();
        await page.getByRole("status").filter({ hasText: "Piesprausts" }).waitFor();
      }
      await page.goto(`${BASE}${ownChat}`, { waitUntil: "networkidle" });
      await page.getByRole("button", { name: /Piespraustās: 1/ }).click();
      await page.getByRole("dialog", { name: /Piespraustās ziņas/ }).waitFor();
      await shot(page, 119 + i, "piespraustas", width);
      await page.keyboard.press("Escape");

      await page.goto(`${BASE}/saglabatas`, { waitUntil: "networkidle" });
      await shot(page, 121 + i, "saglabatas", width);

      await page.goto(`${BASE}${CLUB}/forums`, { waitUntil: "networkidle" });
      await page.locator('a[href*="/forums/"]').first().click();
      await page.waitForURL(/\/forums\/[0-9a-f-]{36}/);
      await page.getByRole("button", { name: "Tēmas darbības" }).first().click();
      await page.getByRole(phone ? "dialog" : "menu", { name: "Tēmas darbības" }).waitFor();
      await shot(page, 123 + i, "foruma-izvelne", width);
      await context.close();
    }
  } finally {
    await browser.close();
    await cleanupTestUsers();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
