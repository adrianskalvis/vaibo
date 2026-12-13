import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 5: faili čatā un ielīmēts kods kā koda bloks.
// Augšupielāde iet uz īstu Supabase Storage (spainis attachments), serveris failu pārbauda pēc baitiem.
const username = `e2e-f${Date.now().toString(36)}`;

// 2x2 PNG ar tEXt bloku (metadati). Pārlūks to pārkodē, tāpēc serverī tas nonāk bez metadatiem.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEHRFWHRDb21tZW50AFJpZ2EsIExW81EdagAAABBJREFUeJxj+B9VBUQMEAoANTYHTXqS6jAAAAAASUVORK5CYII=",
  "base64",
);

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

// Ielīmēšana kā no starpliktuves: Chromium ļauj izveidot ClipboardEvent ar savu DataTransfer.
async function pasteText(page: Page, selector: string, text: string): Promise<void> {
  await page.locator(selector).focus();
  await page.evaluate(
    ([sel, value]) => {
      const dt = new DataTransfer();
      dt.setData("text/plain", value);
      document.querySelector(sel)?.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    },
    [selector, text] as const,
  );
}

test("faili čatā: attēls, koda fails, aizliegts tips, ielīmēts kods", async ({ page }) => {
  await signIn(page);
  const list = page.locator("ol").first();
  const send = page.getByRole("button", { name: "Sūtīt", exact: true });

  await test.step("attēls aiziet ar parakstītu saiti un paliek pēc pārlādes", async () => {
    await page.getByTestId("chat-file-input").setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: PNG });
    await expect(page.getByTestId("attachment-draft").getByRole("img", { name: "foto.png" })).toBeVisible();
    await page.getByLabel(/Ziņa kanālā/).fill("Mans ekrāns");
    await send.click();
    const img = list.getByRole("img", { name: "foto.png" }).last();
    await expect(img).toBeVisible();
    await expect(img).toHaveAttribute("src", /\/storage\/v1\/object\/sign\/attachments\//);
    await expect(page.getByTestId("attachment-draft")).toBeHidden();
    await page.reload();
    const again = page.locator("ol").first().getByRole("img", { name: "foto.png" }).last();
    await expect(again).toBeVisible();
    // Attēls tiešām ielādējās (naturalWidth > 0), ne tikai <img> ar saiti.
    await expect.poll(() => again.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
  });

  await test.step("koda fails ir kartīte ar lejupielādi", async () => {
    await page.getByTestId("chat-file-input").setInputFiles({ name: "main.py", mimeType: "text/x-python", buffer: Buffer.from("print('Sveiks, Vaibo')\n") });
    await expect(page.getByTestId("attachment-draft").getByText("main.py")).toBeVisible();
    await send.click();
    await expect(list.getByRole("link", { name: "Lejupielādēt main.py" }).last()).toBeVisible();
  });

  await test.step("aizliegts tips netiek augšupielādēts", async () => {
    await page.getByTestId("chat-file-input").setInputFiles({ name: "virus.exe", mimeType: "application/octet-stream", buffer: Buffer.from("MZ") });
    await expect(page.getByRole("alert").filter({ hasText: "Šādu failu te nevar pievienot" })).toBeVisible();
    await expect(page.getByTestId("attachment-draft")).toBeHidden();
  });

  await test.step("ielīmēts kods kļūst par koda bloku ar valodu un pogu Kopēt", async () => {
    await page.getByLabel(/Ziņa kanālā/).fill("");
    await pasteText(page, "#composer", "def sveiki(vards):\n    return f\"Sveiks, {vards}\"\n");
    await expect(page.getByLabel(/Ziņa kanālā/)).toHaveValue(/^```python\ndef sveiki/);
    await send.click();
    const lastMessage = list.locator("li").last();
    await expect(lastMessage.getByText("python", { exact: true })).toBeVisible();
    await expect(lastMessage.locator("pre")).toContainText("return f\"Sveiks, {vards}\"");
    await expect(lastMessage.getByRole("button", { name: /Kopēt/ })).toBeVisible();
  });
});
