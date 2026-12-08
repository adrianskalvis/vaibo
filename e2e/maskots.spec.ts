import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";
import { connectDb } from "../scripts/demo/env";

// BACKLOG punkts 33: Vaibiņš lietotnē. Katrā vietā pareizā noskaņa un vienā skatā ne vairāk kā viens maskots.
test.describe.configure({ mode: "serial" });
test.use({ reducedMotion: "reduce" });

const RUN = Date.now().toString(36);
const USER = `e2e-vb${RUN}`;
const SHOTS = "docs/screens/maskots";

async function shot(page: Page, name: string, focus?: string): Promise<void> {
  await page.screenshot({ path: `${SHOTS}/${name}-1440.png` });
  await page.setViewportSize({ width: 390, height: 844 });
  if (focus) await page.locator(focus).evaluate((el) => el.scrollIntoView({ block: "center" }));
  await page.screenshot({ path: `${SHOTS}/${name}-390.png` });
  await page.setViewportSize({ width: 1440, height: 900 });
}

async function expectOneMascot(page: Page, mood: string): Promise<void> {
  await expect(page.locator(`[data-mascot="${mood}"]`)).toBeVisible();
  await expect(page.locator("[data-mascot]")).toHaveCount(1);
}

test.afterAll(async () => {
  await cleanupTestUsers();
});

test("404 lapā ir Vaibiņš ups", async ({ page }) => {
  const res = await page.goto(`/nav-tadas-lapas-${RUN}`);
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "Šādas lapas nav" })).toBeVisible();
  await expectOneMascot(page, "ups");
  await shot(page, "404");
});

test("ienākšanā sveiks, kļūdas lapā ups, sākumlapas beigās pamats", async ({ page }) => {
  await page.goto("/ienakt");
  await expectOneMascot(page, "sveiks");
  await shot(page, "ienakt");

  await page.goto("/ienakt/kluda?iemesls=denied");
  await expectOneMascot(page, "ups");
  await shot(page, "ienakt-kluda");

  await page.goto("/");
  const mascot = page.locator('[data-mascot="pamats"]');
  await mascot.scrollIntoViewIfNeeded();
  await expect(mascot).toBeVisible();
  await expect(page.locator("[data-mascot]")).toHaveCount(1);
  await mascot.evaluate((el) => el.scrollIntoView({ block: "start" }));
  // Stikla navigācija ieslēdzas pēc ritināšanas notikuma. Uzņem tikai pēc tam.
  await expect(page.locator("header").first()).toHaveClass(/bg-glass/);
  await shot(page, "sakumlapa-beigas", '[data-mascot="pamats"]');
});

test("gaišajā režīmā maskots ir tas pats", async ({ page, context }) => {
  await context.addCookies([{ name: "theme", value: "light", url: "http://localhost:3000" }]);
  await page.goto(`/nav-tadas-lapas-${RUN}`);
  await expect(page.locator("html")).toHaveClass(/light/);
  await expectOneMascot(page, "ups");
  await shot(page, "404-gaiss");
  await page.goto("/ienakt");
  await expectOneMascot(page, "sveiks");
  await shot(page, "ienakt-gaiss");
});

test("lietotnes ikona ir Vaibiņš", async ({ page, request }) => {
  await page.goto("/ienakt");
  const href = await page.locator('link[rel="icon"][type="image/svg+xml"]').getAttribute("href");
  expect(href).toMatch(/^\/icon\.svg/);
  const res = await request.get(href!);
  expect(res.ok()).toBe(true);
  expect(await res.text()).toContain("Vaibiņš");
});

test("pirmā uzlīme, sveiciens grupā, tukšas biļetes un apstiprināts projekts", async ({ page }) => {
  await page.goto("/dev-login");
  await page.getByLabel("Segvārds").fill(USER);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.getByRole("button", { name: "Web" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();

  // Onboarding 3. solis: jauna uzlīme, Vaibiņš piemiedz aci.
  const heading = page.getByRole("heading", { name: "Tava pirmā uzlīme" });
  await expect(heading).toBeVisible();
  // Solis iebrauc ar izbalēšanu. Uzņem tikai tad, kad tas ir pilnībā redzams.
  await expect(page.locator("section").filter({ has: heading })).toHaveCSS("opacity", "1");
  await expectOneMascot(page, "mirklis");
  await shot(page, "pirma-uzlime");
  await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
  await page.getByRole("button", { name: "Pielīmēt" }).click();
  await page.waitForURL(/\/g\/[^/]+\/cats$/);
  const slug = new URL(page.url()).pathname.split("/")[2];

  // Pirmā reize grupā: sveiciens ar Vaibiņu, pēc "Aizvērt" vairs nerādās.
  const welcome = page.getByTestId("group-welcome");
  await expect(welcome).toBeVisible();
  await expectOneMascot(page, "sveiks");
  await shot(page, "grupa-sveiks");
  await welcome.getByRole("button", { name: "Aizvērt" }).click();
  await expect(welcome).toBeHidden();
  await page.reload();
  await expect(page.getByRole("textbox").first()).toBeVisible();
  await expect(welcome).toBeHidden();

  // Pirmā uzlīme atnes arī Vaibiņa uzlīmi "Vaibiņš māj" (migrācija v21).
  await page.goto(`/u/${USER}`);
  await expect(page.getByRole("heading", { name: "Uzlīmes (2)" })).toBeVisible();
  await expect(page.locator('img[src="/vaibins/sveiks.svg"]').first()).toBeVisible();

  // Tukšs stāvoklis: jaunam lietotājam biļešu nav.
  await page.goto("/mani-pasakumi");
  await expect(page.getByText("Tev vēl nav biļešu.")).toBeVisible();
  await expectOneMascot(page, "muzika");
  await shot(page, "tukss-biletes");

  // Apstiprināts projekts: iesniedz caur formu, apstiprina datubāzē (administratora loma testā nav vajadzīga).
  await page.goto(`/g/${slug}/projekti`);
  await page.getByRole("button", { name: "Iesniegt projektu" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nosaukums").fill(`Vaibiņa tests ${RUN}`);
  await dialog.getByLabel("GitHub saite").fill(`https://github.com/${USER}/vaibins`);
  await dialog.getByRole("button", { name: "Iesniegt", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Projekts iesniegts" })).toBeVisible();

  const db = await connectDb();
  try {
    const res = await db.query(
      "update ships set status = 'approved' where user_id = (select id from profiles where username = $1)",
      [USER],
    );
    expect(res.rowCount).toBe(1);
  } finally {
    await db.end();
  }
  await page.goto(`/g/${slug}/projekti`);
  const notice = page.getByTestId("ship-approved");
  await expect(notice).toBeVisible();
  await expectOneMascot(page, "mirklis");
  await shot(page, "projekts-apstiprinats");
  await notice.getByRole("button", { name: "Aizvērt" }).click();
  await page.reload();
  await expect(page.getByText(`Vaibiņa tests ${RUN}`).first()).toBeVisible();
  await expect(notice).toBeHidden();
});
