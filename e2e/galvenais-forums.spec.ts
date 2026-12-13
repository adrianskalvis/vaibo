import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 29: viens galvenais forums. Tēma ar grupas birku, filtrs ar vairākām birkām,
// vecās grupas foruma adreses ved uz galveno forumu, viesis lasa, "Forums" galvenajā navigācijā.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const USER = `e2e-fo${RUN}`;
const GROUP = "vtdt-web";
const MAIN_FORUM = "/g/vaibo/forums";
const SHOTS = "docs/screens/forums";
const TITLE = `Kā sākt ar CSS grid ${RUN}`;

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

async function shot(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: `${SHOTS}/${name}-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: `${SHOTS}/${name}-390.png` });
  await page.setViewportSize({ width: 1440, height: 900 });
}

const topicCard = (page: Page) => page.getByTestId("forum-topic").filter({ hasText: TITLE });

let topicId = "";

test.afterAll(async () => {
  await cleanupTestUsers();
});

test("tēma ar grupas birku, filtrs un vecās adreses", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, USER);

  // Lietotājs ir grupas biedrs, citādi grupas birku pielikt nevar.
  await page.goto(`/g/${GROUP}/cats`);
  const join = page.getByRole("button", { name: "Iekšā" }).first();
  if (await join.isVisible()) {
    await join.click();
    await expect(join).toBeHidden();
  }

  // Grupas kanālu sarakstā "forums" ved uz galveno forumu ar grupas birku.
  const channels = page.getByRole("navigation", { name: "Kanāli" });
  await expect(channels.getByRole("link", { name: "forums" })).toHaveAttribute("href", `${MAIN_FORUM}?grupa=${GROUP}`);

  // Vecā grupas foruma adrese.
  await page.goto(`/g/${GROUP}/forums`);
  await expect(page).toHaveURL(`${MAIN_FORUM}?grupa=${GROUP}`);

  // Jauna tēma: filtra grupas birka jau atzīmēta, forma pasaka, ka tēma būs publiska.
  await page.getByRole("button", { name: "Jauna tēma" }).click();
  const dialog = page.getByRole("dialog", { name: "Jauna tēma" });
  await expect(dialog.getByRole("button", { name: `#${GROUP}` })).toHaveAttribute("aria-pressed", "true");
  await expect(dialog.getByTestId("topic-public-note")).toContainText("būs publiska");
  await dialog.getByLabel("Virsraksts").fill(TITLE);
  await dialog.getByLabel("Teksts").fill("Gribu uztaisīt galeriju ar 3 kolonnām. Ar ko sākt?");
  await shot(page, "jauna-tema");
  await dialog.getByRole("button", { name: "Publicēt tēmu" }).click();
  await page.waitForURL(new RegExp(`${MAIN_FORUM}/[0-9a-f-]{36}$`));
  topicId = page.url().split("/").pop() ?? "";
  await expect(page.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  await expect(page.getByRole("link", { name: `#${GROUP}` })).toBeVisible();

  // Vecā tēmas adrese grupā ved uz to pašu tēmu galvenajā forumā.
  await page.goto(`/g/${GROUP}/forums/${topicId}`);
  await expect(page).toHaveURL(`${MAIN_FORUM}/${topicId}`);

  // Filtrs: grupas birka labajā joslā, tad vēl tēmu birka. Vairākas birkas nozīmē "visas".
  await page.goto(MAIN_FORUM);
  const sidebar = page.getByRole("complementary", { name: "Foruma josla" });
  await sidebar.getByRole("link", { name: `#${GROUP}` }).click();
  await expect(page).toHaveURL(`${MAIN_FORUM}?grupa=${GROUP}`);
  await expect(topicCard(page)).toBeVisible();
  const tags = page.getByRole("group", { name: "Birkas" });
  await tags.getByRole("link", { name: "jautājums" }).click();
  await expect(page).toHaveURL(/birka=jaut%C4%81jums/);
  await expect(page).toHaveURL(/grupa=vtdt-web/);
  await expect(topicCard(page)).toBeVisible();
  await shot(page, "filtrs");
  await tags.getByRole("link", { name: "projekts" }).click();
  await expect(page).toHaveURL(/birka=projekts/);
  await expect(topicCard(page)).toHaveCount(0);

  // Neatbildētās: jaunajai tēmai vēl nav atbilžu.
  await page.goto(`${MAIN_FORUM}?sort=neatbildetas&grupa=${GROUP}`);
  await expect(topicCard(page)).toBeVisible();
});

test("forums galvenajā navigācijā un viesis lasa tēmu", async ({ page, browser }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await signIn(page, `${USER}b`);
  await page.getByRole("navigation", { name: "Grupas" }).getByRole("link", { name: "Forums" }).click();
  await expect(page).toHaveURL(MAIN_FORUM);
  await expect(page.getByRole("navigation", { name: "Kārtošana" })).toBeVisible();
  await shot(page, "plusma");

  // Telefonā "Forums" ir apakšējā joslā.
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/atklat");
  await page.getByRole("navigation", { name: "Galvenā" }).getByRole("link", { name: "Forums" }).click();
  await expect(page).toHaveURL(MAIN_FORUM);

  const guest = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const g = await guest.newPage();
  await g.goto(`${MAIN_FORUM}?grupa=${GROUP}`);
  await expect(g.getByTestId("forum-topic").filter({ hasText: TITLE })).toBeVisible();
  await expect(g.getByRole("button", { name: "Jauna tēma" })).toHaveCount(0);
  await g.goto(`${MAIN_FORUM}/${topicId}`);
  await expect(g.getByRole("heading", { level: 1, name: TITLE })).toBeVisible();
  await guest.close();
});
