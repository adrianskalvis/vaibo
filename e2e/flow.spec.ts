import { readFileSync, existsSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// Visa plūsma vienā testā, jo katrs solis balstās uz iepriekšējo (NAKTS_BUVE.md 8. posms).
const username = `e2e-${Date.now().toString(36)}`;
const MESSAGE = `sveiki no testa ${username}`;

// Atbilde uz parādīto jautājumu no demo skripta faila. Ja tās nav, tests pārbauda nepareizas atbildes kļūdu.
// Meklē pēc jautājuma teksta: datubāze dienu maina UTC pusnaktī, Rīgā tas ir 02:00.
function answerFor(question: string): string | null {
  const file = "scripts/demo-quest-answers.md";
  if (!existsSync(file) || !question.trim()) return null;
  const line = readFileSync(file, "utf8")
    .split("\n")
    .find((l) => l.includes(`| ${question.trim()} |`));
  return line?.match(/`([^`]+)`/)?.[1] ?? null;
}

// Testa lietotājs un viņa ziņas nepaliek čatā.
test.afterAll(async () => {
  await cleanupTestUsers();
});

async function seatsTaken(page: Page) {
  return Number(await page.getByRole("meter").first().getAttribute("aria-valuenow"));
}

test("viesis, ienākšana, grupa, čats, pasākums, uzdevums, balva, vāks", async ({ page }) => {
  await test.step("viesis redz sākumlapu un grupas", async () => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Par projektu");
    await page.goto("/atklat");
    await expect(page.getByRole("heading", { name: /Atrodi grupu/ })).toBeVisible();
  });

  await test.step("ienākšana ar /dev-login", async () => {
    await page.goto("/dev-login");
    await page.getByLabel("Segvārds").fill(username);
    await page.getByRole("button", { name: "Ienākt" }).click();
    // /sakums ir maršruta apstrādātājs, kas pāradresē. Klienta adrese var palikt /sakums.
    await expect(page.getByRole("heading", { name: /Kas tev patīk/ })).toBeVisible();
  });

  let clubPath = "";
  await test.step("intereses, grupa, pirmā uzlīme", async () => {
    await page.getByRole("button", { name: "Web" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: "Iekšā", exact: true }).first().click();
    await expect(page.getByRole("button", { name: "Esi iekšā" })).toBeVisible();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
    await page.getByRole("button", { name: "Pielīmēt" }).click();
    await page.waitForURL(/\/g\/[^/]+\/cats$/);
    clubPath = new URL(page.url()).pathname.replace(/\/cats$/, "");
  });

  await test.step("ziņa čatā", async () => {
    const box = page.getByRole("textbox", { name: /^Ziņa kanālā / });
    await box.fill(MESSAGE);
    await box.press("Enter");
    await expect(page.getByText(MESSAGE)).toBeVisible();
  });

  await test.step("pieteikšanās pasākumam maina skaitītāju", async () => {
    await page.goto(`${clubPath}/pasakumi`);
    const card = page.locator(`a[href^="${clubPath}/pasakumi/"]`).first();
    test.skip((await card.count()) === 0, "Grupai nav pasākumu. Palaid npm run demo:seed.");
    await card.click();
    const before = await seatsTaken(page);
    await page.getByRole("button", { name: /^(Iekšā|Stāties rindā)$/ }).click();
    const status = page.getByRole("status").filter({ hasText: /Tu esi/ });
    await expect(status).toBeVisible();
    if ((await status.innerText()).includes("iekšā")) {
      await expect.poll(() => seatsTaken(page)).toBe(before + 1);
    }
  });

  await test.step("šodienas uzdevums", async () => {
    await page.getByRole("button", { name: "Šodienas uzdevums" }).first().click();
    const dialog = page.getByRole("dialog");
    // Otrā rindkopa ir jautājums (pirmā ir "Viens uzdevums dienā").
    const question = await dialog.getByRole("paragraph").nth(1).innerText();
    const answer = answerFor(question);
    await page.getByLabel("Tava atbilde").fill(answer ?? "noteikti-nepareizi");
    await page.getByRole("button", { name: "Iesniegt" }).click();
    if (answer) await expect(dialog.getByRole("status")).toBeVisible();
    else await expect(dialog.getByRole("alert")).toBeVisible();
    await page.keyboard.press("Escape");
  });

  await test.step("balvu plaukts rāda cenu pret tavu XP", async () => {
    await page.goto("/balvas");
    await expect(page.getByRole("heading", { name: "Balvu plaukts" })).toBeVisible();
    await expect(page.getByRole("button", { name: /^(Paņemt balvu|Vēl \d+ XP|Beigusies|Tikai Vaibo\+)$/ }).first()).toBeVisible();
  });

  await test.step("uzlīme ir uz vāka profilā", async () => {
    await page.goto(`/u/${username}`);
    await expect(page.locator("[data-sticker]")).toHaveCount(1);
  });
});
