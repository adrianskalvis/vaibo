import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// Vaibo Compilo (BACKLOG 31): poga "Palaist" čata koda blokam, "Saglabāt", "Dalīties" un kopīgota saite viesim.
const username = `e2e-c${Date.now().toString(36)}`;

test.afterAll(async () => {
  await cleanupTestUsers();
});

async function signIn(page: Page, name = username): Promise<void> {
  await page.goto("/dev-login");
  await page.getByLabel("Segvārds").fill(name);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.getByRole("button", { name: "Web" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
  await page.getByRole("button", { name: "Pielīmēt" }).click();
  await page.waitForURL(/\/g\/[^/]+\/cats$/);
}

test("koda bloks no čata atveras Compilo, saglabājas un atveras viesim pēc saites", async ({ page, browser, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page);
  const marker = `no čata ${Date.now().toString(36)}`;

  await test.step("čatā koda blokam ir poga Palaist", async () => {
    const box = page.getByRole("textbox", { name: /^Ziņa kanālā / });
    await box.fill(`\`\`\`python\nprint("${marker}")\n\`\`\``);
    await box.press("Enter");
    const block = page.getByRole("listitem").filter({ hasText: marker }).last();
    await block.getByRole("button", { name: "Palaist Vaibo Compilo, Python" }).click();
    await page.waitForURL(/\/compilo\?valoda=python/);
  });

  await test.step("Compilo palaiž čata kodu", async () => {
    await expect(page.getByRole("textbox", { name: "Kods, Python" })).toHaveValue(`print("${marker}")`);
    await page.getByRole("button", { name: "Palaist" }).click();
    await expect(page.getByTestId("compilo-output")).toContainText(marker, { timeout: 90_000 });
  });

  let link = "";
  await test.step("Saglabāt un Dalīties", async () => {
    page.once("dialog", (d) => d.accept("Mans čata kods"));
    await page.getByRole("button", { name: "Saglabāt" }).click();
    await expect(page.getByRole("status")).toHaveText("Saglabāts pie taviem koda gabaliem.");
    await expect(page).toHaveURL(/\/compilo\?k=[0-9a-f-]{36}$/);
    link = page.url();

    // Pirms dalīšanās viesis kodu neredz.
    const early = await browser.newPage();
    await early.goto(link);
    await expect(early.getByText("Šo kodu nevar atvērt. Tas ir izdzēsts vai nav kopīgots.")).toBeVisible();
    await early.close();

    await page.getByRole("button", { name: "Dalīties" }).click();
    await expect(page.getByRole("status")).toHaveText("Saite nokopēta. To var atvērt arī bez konta.");
  });

  await test.step("viesis atver saiti un palaiž kodu", async () => {
    const guest = await browser.newPage();
    await guest.goto(link);
    await expect(guest.getByText("Mans čata kods", { exact: true })).toBeVisible();
    await expect(guest.getByRole("textbox", { name: "Kods, Python" })).toHaveValue(`print("${marker}")`);
    await expect(guest.getByRole("link", { name: "Ienāc, lai saglabātu" })).toBeVisible();
    await guest.getByRole("button", { name: "Palaist" }).click();
    await expect(guest.getByTestId("compilo-output")).toContainText(marker, { timeout: 90_000 });
    await guest.close();
  });
});

test("svešs HTML no kopīgotas saites netiek palaists bez klikšķa", async ({ page, browser, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page, `${username}h`);
  await page.goto("/compilo?valoda=html");
  await page.getByRole("textbox", { name: "Kods, HTML, CSS, JS" }).fill('<p>sveši</p><script>console.log("palaists pats")</script>');
  await expect(page.getByTestId("compilo-output")).toContainText("palaists pats");
  page.once("dialog", (d) => d.accept("HTML pārbaude"));
  await page.getByRole("button", { name: "Saglabāt" }).click();
  await expect(page).toHaveURL(/\/compilo\?k=[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "Dalīties" }).click();
  await expect(page.getByRole("status")).toHaveText("Saite nokopēta. To var atvērt arī bez konta.");

  const guest = await browser.newPage();
  await guest.goto(page.url());
  await expect(guest.getByText("HTML pārbaude", { exact: true })).toBeVisible();
  await guest.waitForTimeout(1500);
  await expect(guest.getByTestId("compilo-output")).not.toContainText("palaists pats");
  await guest.getByRole("button", { name: "Palaist" }).click();
  await expect(guest.getByTestId("compilo-output")).toContainText("palaists pats");
  await guest.close();
});

// K cikls (nakts 4 cikls 3): ļauns koda gabala nosaukums. Saskarne to rāda kā tekstu, skripts neizpildās nevienā logā.
test("koda gabala nosaukums ar HTML un emoji paliek teksts", async ({ page, browser, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await signIn(page, `${username}x`);
  const title = `<img src=x onerror="window.__xss=1">🦊 ${"ā".repeat(20)}`;
  await page.goto("/compilo?valoda=javascript");
  page.once("dialog", (d) => d.accept(title));
  await page.getByRole("button", { name: "Saglabāt" }).click();
  await expect(page).toHaveURL(/\/compilo\?k=[0-9a-f-]{36}$/);
  await page.getByRole("button", { name: "Dalīties" }).click();
  await expect(page.getByRole("status")).toHaveText("Saite nokopēta. To var atvērt arī bez konta.");
  const link = page.url();

  // Par garu nosaukumu atraida serveris (līdz 80 zīmēm).
  await page.goto("/compilo?valoda=python");
  page.once("dialog", (d) => d.accept("x".repeat(81)));
  await page.getByRole("button", { name: "Saglabāt" }).click();
  await expect(page.getByRole("status")).toHaveText("Nosaukums ir par garu. Līdz 80 zīmēm.");

  const guest = await browser.newPage();
  await guest.goto(link);
  await expect(guest.getByText(title, { exact: true })).toBeVisible();
  await expect(guest.locator('img[src="x"]')).toHaveCount(0);
  expect(await guest.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  await guest.close();
});
