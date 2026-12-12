import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 24: "/" komandu izvēlne, /help panelis, poga "Kods", koda bloks ar atpakaļpēdiņām un noformējums rindā.
const username = `e2e-k${Date.now().toString(36)}`;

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

test("komandas čatā: / izvēlne, /help, poga Kods, koda bloks un noformējums", async ({ page }) => {
  await signIn(page);
  const box = page.getByRole("textbox", { name: /^Ziņa kanālā / });
  const help = page.getByRole("dialog", { name: "Komandas un noformējums" });
  const messages = page.getByRole("listitem");

  await test.step("tukšā laukā ir padoms par /", async () => {
    await expect(box).toHaveAttribute("placeholder", "Raksti / lai redzētu komandas");
  });

  await test.step("/ atver izvēlni, /he atlasa /help, Enter atver paneli bez ziņas", async () => {
    // Kanālā var jau būt veca ziņa "/help", tāpēc salīdzina skaitu pirms un pēc.
    const helpMessages = messages.filter({ hasText: "/help" });
    const before = await helpMessages.count();
    await box.click();
    await box.pressSequentially("/");
    const menu = page.getByRole("listbox", { name: "Komandas" });
    await expect(menu.getByRole("option")).toHaveCount(7);
    await box.pressSequentially("he");
    await expect(menu.getByRole("option")).toHaveCount(1);
    await expect(menu.getByRole("option").first()).toContainText("/help");
    await box.press("Enter");
    await expect(help).toBeVisible();
    await expect(help.getByText("Šo redzi tikai tu.")).toBeVisible();
    await expect(help.getByText("/so jautājums", { exact: true })).toBeVisible();
    await expect(help.getByRole("heading", { name: "Noformējums", exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(help).toBeHidden();
    await expect(box).toHaveValue("");
    await expect(helpMessages).toHaveCount(before);
  });

  await test.step("/paligs ar Enter un poga ? atver to pašu paneli", async () => {
    await box.fill("/paligs");
    await box.press("Enter");
    await expect(help).toBeVisible();
    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Komandas un noformējums" }).click();
    await expect(help).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(help).toBeHidden();
  });

  const fromButton = `print("${username} poga")`;
  await test.step("poga Kods ieliek bloku, Enter blokā ieliek rindu, Ctrl+Enter nosūta", async () => {
    await page.getByRole("button", { name: "Ielikt koda bloku" }).click();
    await expect(box).toHaveValue("```\n\n```");
    await box.pressSequentially(fromButton);
    await box.press("Enter");
    await expect(box).toHaveValue(`\`\`\`\n${fromButton}\n\n\`\`\``);
    await box.press("Backspace");
    await box.press("ControlOrMeta+Enter");
    await expect(box).toHaveValue("");
    const block = page.locator("figure.code-block").filter({ hasText: fromButton });
    await expect(block).toBeVisible();
    await expect(block.getByRole("button", { name: /Kopēt/ })).toBeVisible();
  });

  const fromTicks = `console.log("${username} pēdiņas");`;
  await test.step("koda bloks ar atpakaļpēdiņām un valodu", async () => {
    await box.fill(`\`\`\`js\n${fromTicks}\n\`\`\``);
    await box.press("End");
    await box.press("Enter");
    const block = page.locator("figure.code-block").filter({ hasText: fromTicks });
    await expect(block).toBeVisible();
    await expect(block.locator("figcaption")).toContainText("js");
  });

  await test.step("treknraksts, kods rindā un pieminēšana", async () => {
    await box.fill(`**${username} trekns** un \`npm run dev\` @${username}`);
    await box.press("Enter");
    const row = messages.filter({ hasText: `${username} trekns` }).last();
    await expect(row.locator("strong", { hasText: `${username} trekns` })).toBeVisible();
    await expect(row.locator("code", { hasText: "npm run dev" })).toBeVisible();
    await expect(row.getByRole("link", { name: `@${username}` })).toHaveAttribute("href", `/u/${username}`);
  });
});
