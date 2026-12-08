import { expect, test, type Locator, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 8: grupu josla kā Discord. Vilkšana pārkārto, grupa uz grupas izveido mapi,
// mapei maina nosaukumu un krāsu, Alt un bultiņa pārvieto ar tastatūru, pēc pārlādes viss ir tāpat.
const username = `e2e-r${Date.now().toString(36)}`;

test.afterAll(async () => {
  await cleanupTestUsers();
});

async function signInWithGroups(page: Page): Promise<void> {
  await page.goto("/dev-login");
  await page.getByLabel("Segvārds").fill(username);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.getByRole("button", { name: "Web" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  // 2. solis: pievienojas ieteiktajām grupām, lai joslā ir vismaz 3 grupas.
  const join = page.getByRole("button", { name: "Iekšā", exact: true });
  await expect(join.first()).toBeVisible();
  const offered = Math.min(await join.count(), 3);
  for (let i = 0; i < offered; i++) {
    await join.first().click();
    await expect(page.getByRole("button", { name: "Esi iekšā" })).toHaveCount(i + 1);
  }
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
  await page.getByRole("button", { name: "Pielīmēt" }).click();
  await page.waitForURL(/\/g\/[^/]+\/cats$/);
  await page.waitForLoadState("networkidle");
}

const railList = (page: Page) => page.getByRole("navigation", { name: "Grupas" }).getByRole("list", { name: "Tavas grupas" });
const order = async (page: Page) => ((await railList(page).getAttribute("data-rail-order")) ?? "").split(",");
const topLevel = (page: Page) =>
  railList(page)
    .locator(":scope > li")
    .evaluateAll((items) =>
      items
        .map((li) => li.getAttribute("data-rail-id") ?? li.querySelector("[data-rail-id]")?.getAttribute("data-rail-id"))
        .filter(Boolean),
    );

// Servera darbība saglabā kārtību: gaida tās atbildi, lai pārlāde redz saglabāto.
const saved = (page: Page) =>
  page.waitForResponse((r) => r.request().method() === "POST" && Boolean(r.request().headers()["next-action"]));

async function dragTo(page: Page, from: Locator, to: Locator, where: "top" | "center"): Promise<void> {
  const a = (await from.boundingBox())!;
  const b = (await to.boundingBox())!;
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  const y = where === "top" ? b.y + 4 : b.y + b.height / 2;
  await page.mouse.move(b.x + b.width / 2, y, { steps: 10 });
  await page.mouse.up();
}

test("grupu josla: pārkārto, izveido mapi, tastatūra, pārlādē un redz to pašu", async ({ page }) => {
  await signInWithGroups(page);
  const rail = railList(page);
  const club = (id: string) => rail.locator(`li[data-rail-id="${id}"]`);

  const start = await order(page);
  expect(start.length).toBeGreaterThanOrEqual(3);
  const [first, second, third] = start;

  // 1. Trešo grupu velk virs pirmās: tā kļūst pirmā.
  let save = saved(page);
  await dragTo(page, club(third), club(first), "top");
  await save;
  expect((await order(page)).slice(0, 3)).toEqual([third, first, second]);

  // 2. Pirmo grupu uzvelk uz trešās: rodas atvērta mape ar abām.
  save = saved(page);
  await dragTo(page, club(first), club(third), "center");
  await save;
  const folderButton = rail.getByRole("button", { name: /^Mape Jaunā mape, 2 grupas$/ });
  await expect(folderButton).toHaveAttribute("aria-expanded", "true");
  expect(await topLevel(page)).toHaveLength(start.length - 1);

  // 3. Labais klikšķis atver logu: mapei nosaukums "Skola" un krāsa "Plūme".
  await folderButton.click({ button: "right" });
  const sheet = page.getByRole("dialog", { name: "Grupu secība joslā" });
  await expect(sheet).toBeVisible();
  save = saved(page);
  await sheet.getByLabel("Mapes nosaukums").fill("Skola");
  await sheet.getByLabel("Mapes nosaukums").press("Enter");
  await save;
  save = saved(page);
  await sheet.locator("label").filter({ has: page.getByRole("radio", { name: "Plūme" }) }).click();
  await expect(sheet.getByRole("radio", { name: "Plūme" })).toBeChecked();
  await save;
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  // 4. Mapi aizver ar klikšķi.
  const skola = rail.getByRole("button", { name: /^Mape Skola, 2 grupas$/ });
  save = saved(page);
  await skola.click();
  await save;
  await expect(skola).toHaveAttribute("aria-expanded", "false");

  // 5. Tastatūra: otrā grupa ar Alt un bultiņu augšup pārlec pāri mapei.
  expect((await topLevel(page))[1]).toBe(second);
  save = saved(page);
  await club(second).getByRole("link").focus();
  await page.keyboard.press("Alt+ArrowUp");
  await save;
  const afterKeys = await topLevel(page);
  expect(afterKeys[0]).toBe(second);
  await expect(club(second).getByRole("link")).toBeFocused();

  // 6. Pārlāde: tā pati kārtība, mape aizvērta, nosaukums un krāsa saglabāti.
  const expected = await order(page);
  await page.reload();
  await page.waitForLoadState("networkidle");
  expect(await order(page)).toEqual(expected);
  expect(await topLevel(page)).toEqual(afterKeys);
  const reloaded = railList(page).getByRole("button", { name: /^Mape Skola, 2 grupas$/ });
  await expect(reloaded).toHaveAttribute("aria-expanded", "false");
  await expect(railList(page).locator('li[data-color="plume"]')).toHaveCount(1);

  // 7. Atver mapi un izvelk vienu grupu ārā: mape ar vienu grupu izjūk.
  save = saved(page);
  await reloaded.click();
  await save;
  const inside = railList(page).locator("li[data-rail-parent]").first();
  const lastTop = railList(page).locator(":scope > li[data-rail-id]").last();
  save = saved(page);
  await dragTo(page, inside, lastTop, "top");
  await save;
  await expect(railList(page).locator('[data-rail-kind="folder"]')).toHaveCount(0);
});
