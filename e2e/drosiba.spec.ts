import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// Kļūdu un drošības cikls (BACKLOG K): galvenes, CSP pārkāpumi un ļauni ievaddati čatā.
const username = `e2e-x${Date.now().toString(36)}`;
const GUEST_PAGES = ["/", "/atklat", "/ienakt", "/ienakt/kluda?iemesls=sakums"] as const;

// Ziņas, kas jārāda kā teksts. Ja kāda izpildās, pārlūks atver dialogu vai maina window.__xss.
const HOSTILE_MESSAGES = [
  `<img src=x onerror="window.__xss=1;alert(1)"> ${username}-1`,
  `<script>window.__xss=2</script> ${username}-2`,
  `[klikšķini](javascript:window.__xss=3) ${username}-3`,
  `🦊🔥 ${"ā".repeat(40)} ${username}-4`,
] as const;

test.afterAll(async () => {
  await cleanupTestUsers();
});

function collectCspViolations(page: Page): string[] {
  const violations: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error" && /Content Security Policy/i.test(msg.text())) violations.push(msg.text());
  });
  return violations;
}

test("drošības galvenes ir katrā lapā", async ({ request }) => {
  for (const path of GUEST_PAGES) {
    const res = await request.get(path);
    const headers = res.headers();
    const csp = headers["content-security-policy"] ?? "";
    expect(csp, path).toContain("frame-ancestors 'none'");
    expect(csp, path).toContain("object-src 'none'");
    expect(csp, path).toContain("base-uri 'self'");
    expect(csp, path).toMatch(/connect-src 'self' https:\/\/[a-z0-9]+\.supabase\.co wss:/);
    expect(headers["x-frame-options"], path).toBe("DENY");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
  }
});

test("viesa lapās nav CSP pārkāpumu", async ({ page }) => {
  const violations = collectCspViolations(page);
  for (const path of GUEST_PAGES) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
  }
  expect(violations).toEqual([]);
});

test("ļauna ziņa čatā paliek teksts", async ({ page }) => {
  const violations = collectCspViolations(page);
  let dialogs = 0;
  page.on("dialog", async (d) => {
    dialogs += 1;
    await d.dismiss();
  });

  await test.step("ienākšana un īsā ievada plūsma", async () => {
    await page.goto("/dev-login");
    await page.getByLabel("Segvārds").fill(username);
    await page.getByRole("button", { name: "Ienākt" }).click();
    await page.getByRole("button", { name: "Web" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
    await page.getByRole("button", { name: "Pielīmēt" }).click();
    await page.waitForURL(/\/g\/[^/]+\/cats$/);
  });

  await test.step("HTML, skripts, javascript: saite un emoji", async () => {
    const box = page.getByRole("textbox", { name: /^Ziņa kanālā / });
    for (const text of HOSTILE_MESSAGES) {
      await box.fill(text);
      await box.press("Enter");
      await expect(page.getByText(text, { exact: true })).toBeVisible();
    }
    await page.reload();
    await expect(page.getByText(HOSTILE_MESSAGES[0], { exact: true })).toBeVisible();
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
    expect(await page.locator('a[href^="javascript:"]').count()).toBe(0);
    expect(dialogs).toBe(0);
  });

  // Lauks pats nogriež pie 2000 zīmēm (maxLength). Serveris to pārbauda vēlreiz ar zod (lib/actions/chat.ts).
  await test.step("ziņa pāri 2000 zīmēm tiek nogriezta pie 2000", async () => {
    const box = page.getByRole("textbox", { name: /^Ziņa kanālā / });
    await box.fill(`${username}-garš ${"x".repeat(2001)}`);
    expect((await box.inputValue()).length).toBe(2000);
    await box.press("Enter");
    await expect(page.getByText(new RegExp(`^${username}-garš x+$`))).toBeVisible();
  });

  // Regresija: insert ar RETURNING krita uz read_clubs politiku, poga "Izveidot grupu" nestrādāja.
  await test.step("jauna grupa tiek izveidota", async () => {
    await page.goto("/jauna-grupa");
    await page.getByLabel("Nosaukums").fill(`e2e grupa ${username.slice(-6)}`);
    await page.getByRole("button", { name: "Izveidot grupu" }).click();
    await page.waitForURL(/\/g\/e2e-grupa-[^/]+\/cats$/);
  });

  expect(violations).toEqual([]);
});
