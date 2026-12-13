import { expect, test, type Locator, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// K cikls 9: grupas birku pārvaldība galvenajā forumā (rpc_create_club_tag, rpc_delete_club_tag).
// Grupas administrators veido un dzēš birkas datorā un telefonā, pēdējo birku dzēst nevar,
// HTML birkas nosaukumā paliek teksts, parasts biedrs pārvaldību neredz.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const OWNER = `e2e-tg${RUN}`;
const MEMBER = `e2e-tm${RUN}`;
const MAIN_FORUM = "/g/vaibo/forums";
const SHOTS = "docs/screens/forums";
const EVIL_NAME = "<b>Treknais</b> 😀";
const TAG_A = `e2e-a${RUN}`.slice(0, 30);
const TAG_B = `e2e-b${RUN}`.slice(0, 30);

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

// Pārvaldība ir divreiz: labajā joslā (no 1024 px) un zem plūsmas telefonā. Testi strādā tikai redzamajā.
const sidebar = (page: Page): Locator => page.getByRole("complementary", { name: "Foruma josla" });
const phonePanel = (page: Page): Locator => page.getByRole("region", { name: "Grupas birku pārvaldība" });
const tagList = (scope: Locator): Locator => scope.getByRole("list", { name: /birkas$/ });

async function createTag(scope: Locator, slug: string, name: string): Promise<void> {
  await scope.getByLabel("Birka bez #").fill(slug);
  await scope.getByLabel("Nosaukums").fill(name);
  await scope.getByRole("button", { name: "Izveidot birku" }).click();
  await expect(scope.getByRole("status").filter({ hasText: `Birka #${slug} izveidota.` })).toBeVisible();
}

test.afterAll(async () => {
  await cleanupTestUsers();
});

test("grupas administrators veido un dzēš birkas", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, OWNER);
  await page.goto("/jauna-grupa");
  await page.getByLabel("Nosaukums").fill(`e2e grupa tg${RUN.slice(-6)}`);
  await page.getByRole("button", { name: "Izveidot grupu" }).click();
  await page.waitForURL(/\/g\/e2e-grupa-[^/]+\/cats$/);
  clubSlug = new URL(page.url()).pathname.split("/")[2];

  await page.goto(MAIN_FORUM);
  const side = sidebar(page);
  await side.getByText("Pārvaldīt birkas", { exact: true }).click();
  const list = tagList(side);
  await expect(list.getByRole("listitem")).toHaveCount(1);
  // Vienīgā birka: dzēšanas poga nav aktīva.
  await expect(list.getByRole("button", { name: /^Dzēst birku #/ })).toBeDisabled();

  // HTML nosaukumā paliek teksts, elements <b> netiek izveidots.
  await createTag(side, TAG_A, EVIL_NAME);
  await expect(list.getByText(EVIL_NAME)).toBeVisible();
  await expect(list.locator("b")).toHaveCount(0);

  await createTag(side, TAG_B, "Otrā");
  await expect(list.getByRole("listitem")).toHaveCount(3);
  await expect(side.getByText("Grupai jau ir 3 birkas. Lai izveidotu jaunu, izdzēs kādu.")).toBeVisible();
  await expect(side.getByLabel("Birka bez #")).toHaveCount(0);
  await page.screenshot({ path: `${SHOTS}/birkas-parvaldiba-1440.png` });

  // Dzēšana ar apstiprinājumu: birka pazūd, forma atkal redzama.
  await list.getByRole("button", { name: `Dzēst birku #${TAG_B}` }).click();
  const sheet = page.getByRole("dialog", { name: `Dzēst birku #${TAG_B}?` });
  await expect(sheet.getByText("Tēmas paliks forumā, tikai bez šīs birkas.")).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/birkas-dzesana-1440.png` });
  await sheet.getByRole("button", { name: "Dzēst birku" }).click();
  await expect(sheet).toBeHidden();
  await expect(list.getByRole("listitem")).toHaveCount(2);
  await expect(side.getByLabel("Birka bez #")).toBeVisible();

  // Telefonā labās joslas nav, pārvaldība ir zem plūsmas.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  const panel = phonePanel(page);
  await panel.getByText("Pārvaldīt birkas", { exact: true }).click();
  await expect(tagList(panel).getByRole("listitem")).toHaveCount(2);
  await panel.scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SHOTS}/birkas-parvaldiba-390.png` });

  await tagList(panel).getByRole("button", { name: `Dzēst birku #${TAG_A}` }).click();
  const phoneSheet = page.getByRole("dialog", { name: `Dzēst birku #${TAG_A}?` });
  await expect(phoneSheet.getByRole("button", { name: "Dzēst birku" })).toBeVisible();
  await page.screenshot({ path: `${SHOTS}/birkas-dzesana-390.png` });
  await phoneSheet.getByRole("button", { name: "Dzēst birku" }).click();
  await expect(phoneSheet).toBeHidden();
  await expect(tagList(panel).getByRole("listitem")).toHaveCount(1);
  await expect(tagList(panel).getByRole("button", { name: /^Dzēst birku #/ })).toBeDisabled();
  await expect(panel.getByText("Vismaz vienai birkai jāpaliek.")).toBeVisible();

  // Gaišais režīms dokumentācijai: kontrasts sarkanajai miskastei un klusajam tekstam.
  await page.context().addCookies([{ name: "theme", value: "light", url: page.url() }]);
  await page.reload();
  await phonePanel(page).getByText("Pārvaldīt birkas", { exact: true }).click();
  await phonePanel(page).scrollIntoViewIfNeeded();
  await page.screenshot({ path: `${SHOTS}/birkas-parvaldiba-gaiss-390.png` });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.reload();
  await sidebar(page).getByText("Pārvaldīt birkas", { exact: true }).click();
  await page.screenshot({ path: `${SHOTS}/birkas-parvaldiba-gaiss-1440.png` });
});

test("parasts biedrs birku pārvaldību neredz", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, MEMBER);
  await page.goto(`/g/${clubSlug}/cats`);
  const join = page.getByRole("button", { name: "Iekšā" }).first();
  await join.click();
  await expect(join).toBeHidden();
  await page.goto(MAIN_FORUM);
  await expect(page.getByRole("heading", { name: "Grupu birkas" })).toBeVisible();
  await expect(page.getByText("Pārvaldīt birkas", { exact: true })).toHaveCount(0);
});
