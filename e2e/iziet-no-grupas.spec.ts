import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// K cikls 15: "Iziet no grupas" grupas iestatījumos (leaveClub agrāk bija bez pogas).
// Biedrs iziet ar apstiprinājumu, vienīgais kapteinis iziet nevar, galvenajā grupā pogas nav.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const OWNER = `e2e-lo${RUN}`;
const MEMBER = `e2e-lm${RUN}`;
const SHOTS = "docs/screens/grupa";

test.use({ reducedMotion: "reduce" });

let clubSlug = "";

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

// rpc_leave_club ļauj pēdējam kapteinim iziet tikai tad, ja grupā vairs neviena nav.
test("vienīgais kapteinis iziet nevar, kamēr grupā ir biedri", async ({ browser }) => {
  const ownerCtx = await browser.newContext();
  const page = await ownerCtx.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, OWNER);
  await page.goto("/jauna-grupa");
  await page.getByLabel("Nosaukums").fill(`e2e grupa lo${RUN.slice(-6)}`);
  await page.getByRole("button", { name: "Izveidot grupu" }).click();
  await page.waitForURL(/\/g\/e2e-grupa-[^/]+\/cats$/);
  clubSlug = new URL(page.url()).pathname.split("/")[2];

  const stayCtx = await browser.newContext();
  const stay = await stayCtx.newPage();
  await signIn(stay, `${MEMBER}s`);
  await stay.goto(`/g/${clubSlug}/cats`);
  await stay.getByRole("button", { name: "Iekšā" }).first().click();
  await expect(stay.getByRole("button", { name: "Iekšā" })).toHaveCount(0);
  await stayCtx.close();

  await page.goto(`/g/${clubSlug}/iestatijumi`);
  await page.getByRole("button", { name: "Iziet no grupas" }).click();
  await page.getByRole("button", { name: "Iziet no grupas" }).click();
  await expect(page.getByText("Vispirms iecel citu administratoru")).toBeVisible();
  await expect(page).toHaveURL(new RegExp(`/g/${clubSlug}/iestatijumi$`));
  await ownerCtx.close();
});

test("biedrs iziet no grupas ar apstiprinājumu", async ({ page }) => {
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    if (width === 390) await signIn(page, MEMBER);
    await page.goto(`/g/${clubSlug}/cats`);
    await page.getByRole("button", { name: "Iekšā" }).first().click();
    await expect(page.getByRole("button", { name: "Iekšā" })).toHaveCount(0);

    await page.goto(`/g/${clubSlug}/iestatijumi`);
    await page.getByRole("button", { name: "Iziet no grupas" }).click();
    await page.getByRole("button", { name: "Palikt" }).click();
    await page.getByRole("button", { name: "Iziet no grupas" }).click();
    await expect(page.getByText("Ziņas paliks.")).toBeVisible();
    await page.screenshot({ path: `${SHOTS}/iziet-no-grupas-${width}.png`, fullPage: false });
    await page.getByRole("button", { name: "Iziet no grupas" }).click();
    await page.waitForURL((url) => !url.pathname.includes(clubSlug));

    await page.goto(`/g/${clubSlug}/cats`);
    await expect(page.getByRole("button", { name: "Iekšā" }).first()).toBeVisible();
  }
});

test("galvenajā grupā pogas Iziet nav", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, `${MEMBER}b`);
  await page.goto("/g/vaibo/iestatijumi");
  await expect(page.getByRole("heading", { name: "Grupas iestatījumi" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Iziet no/ })).toHaveCount(0);
});
