import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 21: Vaibo+ pirkums ar Stripe testa karti 4242. Viens solis no pogas līdz apmaksai,
// lapa "Vaibo+ ir ieslēgts" ar Vaibiņu, pēc tam poga "Pārvaldīt abonementu" atver Stripe Customer Portal.
// Iet uz īstu Stripe testa režīmā. Ja atslēgas nav, tests tiek izlaists.
const username = `e2e-s${Date.now().toString(36)}`;
// ATTELI=1 saglabā dokumentācijas attēlus 191 līdz 195 (docs/dokumentacijai/atteli).
const shots = process.env.ATTELI === "1";
const shot = (page: Page, name: string) =>
  shots ? page.screenshot({ path: `docs/dokumentacijai/atteli/${name}.png` }) : Promise.resolve(Buffer.alloc(0));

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

// Jaunajā Stripe Checkout forma ir iframe "elements-inner".
async function payWithTestCard(page: Page): Promise<void> {
  await page.waitForURL(/checkout\.stripe\.com/, { timeout: 30_000 });
  const form = page.frameLocator('iframe[src*="elements-inner-habanero"]');
  await form.locator("#payment-numberInput").waitFor();
  await shot(page, "191-stripe-checkout-1440");
  await form.locator("#linkAuthentication-emailInput").fill(`${username}@example.com`);
  await form.locator("#payment-numberInput").fill("4242 4242 4242 4242");
  await form.locator("#payment-expiryInput").fill("12 / 34");
  await form.locator("#payment-cvcInput").fill("123");
  await form.locator("#payment-nameInput").fill("Testa Skolotājs");
  await form.locator("#payment-countryInput").selectOption("LV");
  const linkOptIn = form.locator("#payment-linkOptInInput");
  if (await linkOptIn.isChecked()) await linkOptIn.uncheck();
  await form.getByTestId("payment-form-submit-button").click();
}

test("Vaibo+ pirkums ar testa karti un abonementa pārvaldība", async ({ page }) => {
  test.setTimeout(180_000);
  await signIn(page);
  await page.goto("/vaibo-plus#plans");
  test.skip(await page.getByText("Pirkt vēl nevar, Stripe nav pieslēgts.").isVisible(), "Stripe testa atslēgas nav");

  await page.locator("#plans").getByRole("button", { name: "Ieslēgt", exact: true }).click();
  await payWithTestCard(page);

  await page.waitForURL(/\/vaibo-plus\/paldies\?s=cs_test_/, { timeout: 60_000 });
  await expect(page.getByRole("heading", { name: "Vaibo+ ir ieslēgts" })).toBeVisible();
  await expect(page.locator('img[data-mascot="mirklis"]')).toBeVisible();
  await shot(page, "192-vaibo-plus-ieslegts-1440");
  await page.setViewportSize({ width: 390, height: 844 });
  await shot(page, "193-vaibo-plus-ieslegts-390");

  await page.getByRole("link", { name: "Atvērt Vaibo+" }).click();
  const manage = page.getByRole("button", { name: "Pārvaldīt abonementu" });
  await manage.scrollIntoViewIfNeeded();
  await shot(page, "194-vaibo-plus-parvaldit-390");
  await manage.click();
  await page.waitForURL(/billing\.stripe\.com/, { timeout: 30_000 });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByText(/Vaibo\+/).first().waitFor();
  await shot(page, "195-stripe-portals-1440");
});
