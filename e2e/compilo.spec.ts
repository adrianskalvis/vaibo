import { expect, test, type Page } from "@playwright/test";

// Vaibo Compilo (BACKLOG 31): viesis palaiž piemēru katrā valodā, bezgalīgs cikls tiek apturēts,
// kods smilškastē netiek pie sīkdatnēm, lapas DOM un tīkla.

const output = (page: Page) => page.getByTestId("compilo-output");

async function pick(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Valodas" }).getByRole("button", { name, exact: true }).click();
}

async function typeCode(page: Page, code: string) {
  const editor = page.getByRole("textbox", { name: /^Kods,/ });
  await editor.fill(code);
}

async function runAndWait(page: Page, timeout = 60_000) {
  await page.getByRole("button", { name: "Palaist" }).click();
  await expect(page.locator("[data-state]")).toHaveAttribute("data-state", "finished", { timeout });
}

test.describe("Vaibo Compilo", () => {
  test.beforeEach(async ({ context, page }) => {
    // Sīkdatne, ko smilškastes kods mēģinās nolasīt.
    await context.addCookies([{ name: "compilo_secret", value: "slepens123", url: "http://localhost:3000" }]);
    await page.goto("/compilo");
    await expect(page.getByRole("heading", { name: "Vaibo Compilo" })).toBeVisible();
  });

  test("palaiž sākuma piemēru katrā valodā", async ({ page }) => {
    await pick(page, "Python");
    await page.getByRole("textbox", { name: "Ievade" }).fill("Anna");
    await runAndWait(page, 90_000);
    await expect(output(page)).toContainText("Sveiks, Anna!");
    await expect(output(page)).toContainText("Kvadrāti: [1, 4, 9, 16, 25]");

    await pick(page, "JavaScript");
    await page.getByRole("textbox", { name: "Ievade" }).fill("Jānis");
    await runAndWait(page);
    await expect(output(page)).toContainText("Sveiks, Jānis!");
    await expect(output(page)).toContainText("Summa: 23");

    await pick(page, "PHP");
    await page.getByRole("textbox", { name: "Ievade" }).fill("Līga");
    await runAndWait(page, 90_000);
    await expect(output(page)).toContainText("Sveiks, Līga!");
    await expect(output(page)).toContainText("Lielākais: 5");

    await pick(page, "HTML, CSS, JS");
    const preview = page.frameLocator("#compilo-preview");
    await expect(preview.getByRole("heading", { name: "Spied pogu" })).toBeVisible();
    await preview.getByRole("button", { name: "Spied" }).click();
    await expect(preview.getByRole("heading", { name: "Nospiests 1 reizes" })).toBeVisible();
    await expect(output(page)).toContainText("klikšķis 1");
  });

  test("kļūda rāda rindas numuru", async ({ page }) => {
    await pick(page, "JavaScript");
    await typeCode(page, 'console.log("viens");\nnavTadas();\n');
    await runAndWait(page);
    await expect(output(page)).toContainText("Kļūda 2. rindā: ReferenceError");

    await pick(page, "Python");
    await typeCode(page, 'print("viens")\n\nx = 1 / 0\n');
    await runAndWait(page, 90_000);
    await expect(output(page)).toContainText("line 3");
    await expect(output(page)).toContainText("ZeroDivisionError");
  });

  test("bezgalīgs cikls tiek apturēts ar pogu un pēc 10 sekundēm", async ({ page }) => {
    await pick(page, "JavaScript");
    await typeCode(page, "while (true) {}\n");
    await page.getByRole("button", { name: "Palaist" }).click();
    await page.getByRole("button", { name: "Apturēt" }).click();
    await expect(output(page)).toContainText("Apturēts.");
    await expect(page.getByRole("button", { name: "Palaist" })).toBeVisible();

    await page.getByRole("button", { name: "Palaist" }).click();
    await expect(output(page)).toContainText("ilgāk par 10 sekundēm", { timeout: 20_000 });

    // Pēc apturēšanas smilškaste strādā tālāk.
    await typeCode(page, 'console.log("atkal strādā");\n');
    await runAndWait(page);
    await expect(output(page)).toContainText("atkal strādā");
  });

  test("kods nevar nolasīt sīkdatnes, lapas DOM un sūtīt tīkla pieprasījumus", async ({ page }) => {
    await pick(page, "JavaScript");
    await typeCode(
      page,
      [
        'console.log("document:", typeof document);',
        'try { console.log("parent:", parent.document.cookie); } catch (e) { console.log("parent: bloķēts"); }',
        'fetch("/api/profils").then(() => console.log("tīkls: atļauts")).catch(() => console.log("tīkls: bloķēts"));',
        'fetch("https://example.com").then(() => console.log("ārējais: atļauts")).catch(() => console.log("ārējais: bloķēts"));',
      ].join("\n"),
    );
    await page.getByRole("button", { name: "Palaist" }).click();
    await expect(output(page)).toContainText("document: undefined");
    await expect(output(page)).toContainText("parent: bloķēts");
    await expect(output(page)).toContainText("tīkls: bloķēts");
    await expect(output(page)).toContainText("ārējais: bloķēts");
    await expect(output(page)).not.toContainText("slepens123");

    // HTML priekšskatījums: sīkdatnes un vecāka lapa nav pieejamas, tīkls aizliegts.
    await pick(page, "HTML, CSS, JS");
    await typeCode(
      page,
      [
        "<p>drošība</p><script>",
        'try { console.log("cookie:", document.cookie); } catch (e) { console.log("cookie: bloķēts"); }',
        'try { console.log("parent:", parent.document.title); } catch (e) { console.log("parent: bloķēts"); }',
        'fetch("/api/profils").then(() => console.log("tīkls: atļauts")).catch(() => console.log("tīkls: bloķēts"));',
        "</script>",
      ].join("\n"),
    );
    await expect(output(page)).toContainText("cookie: bloķēts");
    await expect(output(page)).toContainText("parent: bloķēts");
    await expect(output(page)).toContainText("tīkls: bloķēts");
    await expect(output(page)).not.toContainText("slepens123");
  });

  test("C un C++ ir sarakstā ar zīmi drīz", async ({ page }) => {
    await pick(page, "C++");
    await expect(page.getByText("C++ kompilators vēl tiek pieslēgts")).toBeVisible();
    await expect(page.getByRole("button", { name: "Palaist" })).toBeDisabled();
  });
});
