import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 6: profila bilde. Ievelk failu uz avatāra, apgriež, saglabā, un čats citā cilnē
// parāda jauno bildi bez pārlādes. Augšupielāde iet uz īstu Supabase Storage (spainis avatars).
const username = `e2e-a${Date.now().toString(36)}`;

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

// Vilkšana no darbvirsmas: pārlūkā uzzīmē 600 x 400 PNG un nomet to uz elementa ar drop notikumu.
async function dropImage(page: Page, selector: string): Promise<void> {
  await page.evaluate(async (sel) => {
    const canvas = document.createElement("canvas");
    canvas.width = 600;
    canvas.height = 400;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#2b7a4b";
    ctx.fillRect(0, 0, 600, 400);
    ctx.fillStyle = "#f5c542";
    ctx.fillRect(250, 150, 100, 100);
    const blob = await new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), "image/png"));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], "es.png", { type: "image/png" }));
    const target = document.querySelector(sel)!;
    target.dispatchEvent(new DragEvent("dragover", { dataTransfer: dt, bubbles: true, cancelable: true }));
    target.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
  }, selector);
}

test("profila bilde: ievelk, apgriež, čatā mainās bez pārlādes, uzlīme kā avatārs", async ({ page, context }) => {
  await signIn(page);
  const chat = page;
  const list = chat.locator("ol").first();
  await chat.getByLabel(/Ziņa kanālā/).fill("Tūlīt būs bilde");
  await chat.getByRole("button", { name: "Sūtīt", exact: true }).click();
  const myAvatar = list.locator("li").filter({ hasText: "Tūlīt būs bilde" }).last().locator("[data-avatar]");
  await expect(myAvatar).toBeVisible();
  const myId = await myAvatar.getAttribute("data-avatar");
  expect(myId).toMatch(/^[0-9a-f-]{36}$/);
  // Ja čats pārlādētos, šī atzīme pazustu.
  await chat.evaluate(() => ((window as unknown as { __noReload: number }).__noReload = 1));

  const profile = await context.newPage();
  await profile.goto(`/u/${username}`);
  const avatarButton = profile.getByRole("button", { name: "Mainīt profila bildi" });

  await test.step("ievilkta bilde atveras apgriešanai un saglabājas 512 x 512", async () => {
    await dropImage(profile, 'button[aria-label="Mainīt profila bildi"]');
    const dialog = profile.getByRole("dialog", { name: "Profila bilde" });
    await expect(dialog.getByRole("group", { name: /Bildes izgriezums/ })).toBeVisible();
    await dialog.getByRole("button", { name: "Tuvināt" }).click();
    await dialog.getByRole("button", { name: "Saglabāt bildi" }).click();
    await expect(dialog).toBeHidden();
    const img = avatarButton.locator("img");
    await expect(img).toHaveAttribute("src", new RegExp(`/storage/v1/object/public/avatars/${myId}/[0-9a-f-]{36}\\.(webp|jpg)$`));
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBe(512);
  });

  await test.step("čats otrā cilnē rāda jauno bildi bez pārlādes", async () => {
    const chatImg = list.locator(`img[data-avatar="${myId}"]`).last();
    await expect(chatImg).toHaveAttribute("src", new RegExp(`/avatars/${myId}/`));
    expect(await chat.evaluate(() => (window as unknown as { __noReload?: number }).__noReload)).toBe(1);
  });

  await test.step("uzlīme kā avatārs bez augšupielādes", async () => {
    await avatarButton.click();
    const dialog = profile.getByRole("dialog", { name: "Profila bilde" });
    await dialog.getByRole("button", { name: /^Uzlīme / }).first().click();
    await expect(dialog).toBeHidden();
    await expect(list.locator(`img[data-avatar="${myId}"]`).last()).toHaveAttribute("src", /^\/stickers\/[a-z0-9_-]+\.svg$/);
  });

  await test.step("serveris atsaka svešu Origin un failu, kas nav attēls", async () => {
    const noOrigin = await profile.request.post("/api/avatar", { data: Buffer.from("nav bilde"), headers: { "Content-Type": "image/png" } });
    expect(noOrigin.status()).toBe(403);
    const origin = new URL(profile.url()).origin;
    const junk = await profile.request.post("/api/avatar", { data: Buffer.from("nav bilde"), headers: { "Content-Type": "image/png", Origin: origin } });
    expect(junk.status()).toBe(415);
  });
});
