import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 3: emoji izvēlne, ":nosaukums" pabeigšana un emoji reakcijas čatā un forumā.
const username = `e2e-m${Date.now().toString(36)}`;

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

test("emoji čatā un forumā: izvēlne, pabeigšana, reakcijas", async ({ page }) => {
  await signIn(page);
  const box = page.getByRole("textbox", { name: /^Ziņa kanālā / });

  await test.step(":uguns ar Enter ieliek 🔥, otrs Enter nosūta", async () => {
    await box.click();
    await box.pressSequentially(`${username} pabeigšana :uguns`);
    const list = page.getByRole("listbox", { name: "Emoji ieteikumi" });
    await expect(list.getByRole("option").first()).toContainText("🔥");
    await box.press("Enter");
    await expect(box).toHaveValue(`${username} pabeigšana 🔥`);
    await box.press("Enter");
    await expect(page.getByText(`${username} pabeigšana 🔥`, { exact: true })).toBeVisible();
  });

  await test.step("pabeigts :fire: kļūst par 🔥 jau rakstot", async () => {
    await box.pressSequentially(`${username} kods :fire:`);
    await expect(box).toHaveValue(`${username} kods 🔥`);
    await box.press("Enter");
    await expect(page.getByText(`${username} kods 🔥`, { exact: true })).toBeVisible();
  });

  const MESSAGE = `${username} izvēlne ❤️`;
  await test.step("izvēlnē meklē latviski un nosūta ❤️", async () => {
    await box.fill(`${username} izvēlne `);
    await page.getByRole("button", { name: "Ielikt emoji" }).click();
    const dialog = page.getByRole("dialog", { name: "Emoji" });
    await expect(dialog.getByRole("navigation", { name: "Emoji kategorijas" }).getByRole("button")).not.toHaveCount(0);
    await dialog.getByLabel("Meklēt emoji").fill("sirds");
    await dialog.getByRole("button", { name: "sirds", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(box).toHaveValue(MESSAGE);
    await box.press("Enter");
    await expect(page.getByText(MESSAGE, { exact: true })).toBeVisible();
  });

  await test.step("reakcija ar emoji uz ziņu, noņemšana un ātrā reakcija", async () => {
    const row = page.getByRole("listitem").filter({ hasText: MESSAGE });
    await row.hover();
    await row.getByRole("button", { name: "Reakcija ar emoji" }).click();
    const dialog = page.getByRole("dialog", { name: "Reakcija ar emoji" });
    await dialog.getByLabel("Meklēt emoji").fill("raķete");
    await dialog.getByRole("button", { name: "raķete", exact: true }).click();
    const rocket = row.getByRole("button", { name: "🚀: 1" });
    await expect(rocket).toHaveAttribute("aria-pressed", "true");
    await rocket.click();
    await expect(rocket).toBeHidden();

    // Pēdējā lietotā emoji ir pirmā ātrajās reakcijās.
    await row.hover();
    await row.getByRole("button", { name: "Reaģēt ar 🚀" }).click();
    // aria-busy="false": serveris ierakstu ir apstiprinājis, pārlāde to vairs nepārtrauc.
    await expect(row.getByRole("button", { name: "🚀: 1" })).toHaveAttribute("aria-busy", "false");
  });

  await test.step("reakcija paliek pēc pārlādes", async () => {
    await page.reload();
    const row = page.getByRole("listitem").filter({ hasText: MESSAGE });
    await expect(row.getByRole("button", { name: "🚀: 1" })).toHaveAttribute("aria-pressed", "true");
  });

  await test.step("foruma tēmai reakcija ar emoji, paliek pēc pārlādes", async () => {
    // Galvenajā grupā tēmu nav. Demo grupa ar tēmām, tai pievienojas.
    const forumClub = "/g/vtdt-web";
    await page.goto(`${forumClub}/forums`);
    const join = page.getByRole("button", { name: "Iekšā", exact: true }).first();
    if (await join.isVisible()) {
      await join.click();
      // Biedram parādās poga "Jauna tēma".
      await expect(page.getByRole("button", { name: "Jauna tēma" })).toBeVisible();
    }
    const topic = page.locator(`a[href^="${forumClub}/forums/"]`).first();
    // Tēmas nāk no demo datiem (npm run demo:seed).
    await expect(topic).toBeVisible();
    await topic.click();
    const postReactions = () => page.locator("article").getByRole("group", { name: "Reakcijas" }).first();
    await page.locator("article").getByRole("button", { name: "Reakcija ar emoji" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Reakcija ar emoji" });
    await dialog.getByLabel("Meklēt emoji").fill("svētki");
    await dialog.getByRole("button", { name: "svētki", exact: true }).click();
    await expect(postReactions().getByRole("button", { name: /^🎉: \d+$/ })).toHaveAttribute("aria-pressed", "true");
    await expect(postReactions().getByRole("button", { name: /^🎉: \d+$/ })).toHaveAttribute("aria-busy", "false");
    await page.reload();
    await expect(postReactions().getByRole("button", { name: /^🎉: \d+$/ })).toHaveAttribute("aria-pressed", "true");
  });
});
