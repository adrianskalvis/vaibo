import { expect, test, type Page } from "@playwright/test";

// K cikls 12: Vaibo Compilo smilškastes robežas, ko compilo.spec.ts vēl nepārbaudīja.
// Kods nevar lasīt localStorage un IndexedDB, pārvietot Vaibo lapu, atvērt logus, atvērt WebSocket,
// un Python un PHP netiek pie tīkla.

const output = (page: Page) => page.getByTestId("compilo-output");

async function pick(page: Page, name: string) {
  await page.getByRole("navigation", { name: "Valodas" }).getByRole("button", { name, exact: true }).click();
}

async function typeCode(page: Page, lines: string[]) {
  await page.getByRole("textbox", { name: /^Kods,/ }).fill(lines.join("\n"));
}

async function runAndWait(page: Page, timeout = 60_000) {
  await page.getByRole("button", { name: "Palaist" }).click();
  await expect(page.locator("[data-state]")).toHaveAttribute("data-state", "finished", { timeout });
}

test.describe("Compilo smilškaste", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/compilo");
    // Vaibo lapas krātuve, ko smilškastes kods mēģinās nolasīt.
    await page.evaluate(() => localStorage.setItem("compilo_secret", "slepens456"));
    await expect(page.getByRole("heading", { name: "Vaibo Compilo" })).toBeVisible();
  });

  test("JavaScript netiek pie krātuves, WebSocket un Vaibo lapas", async ({ page }) => {
    let popups = 0;
    page.on("popup", () => popups++);
    await pick(page, "JavaScript");
    await typeCode(page, [
      'try { console.log("ls:", localStorage.getItem("compilo_secret")); } catch (e) { console.log("ls: bloķēts"); }',
      'try { indexedDB.open("x").onerror = () => console.log("idb: bloķēts"); console.log("idb: mēģināts"); } catch (e) { console.log("idb: bloķēts"); }',
      'try { const w = new WebSocket("ws://localhost:3000/"); w.onopen = () => console.log("ws: atļauts"); w.onerror = () => console.log("ws: bloķēts"); } catch (e) { console.log("ws: bloķēts"); }',
      'try { importScripts("https://example.com/x.js"); console.log("import: atļauts"); } catch (e) { console.log("import: bloķēts"); }',
      'setTimeout(() => console.log("beigas"), 1500);',
    ]);
    await runAndWait(page);
    await expect(output(page)).toContainText("beigas");
    await expect(output(page)).toContainText("ls: bloķēts");
    await expect(output(page)).toContainText("import: bloķēts");
    await expect(output(page)).not.toContainText("ws: atļauts");
    await expect(output(page)).not.toContainText("slepens456");
    expect(popups).toBe(0);
  });

  test("HTML priekšskatījums nevar pārvietot lapu, atvērt logu un lasīt krātuvi", async ({ page }) => {
    let popups = 0;
    page.on("popup", () => popups++);
    await pick(page, "HTML, CSS, JS");
    await typeCode(page, [
      "<p>robežas</p><script>",
      'try { console.log("ls:", localStorage.getItem("compilo_secret")); } catch (e) { console.log("ls: bloķēts"); }',
      'try { top.location = "https://example.com"; console.log("top: mēģināts"); } catch (e) { console.log("top: bloķēts"); }',
      'try { const w = window.open("https://example.com"); console.log("open:", w ? "atļauts" : "bloķēts"); } catch (e) { console.log("open: bloķēts"); }',
      'try { const f = document.createElement("form"); f.action = "https://example.com"; document.body.append(f); f.submit(); console.log("forma: mēģināts"); } catch (e) { console.log("forma: bloķēts"); }',
      "</script>",
    ]);
    await expect(output(page)).toContainText("ls: bloķēts");
    await expect(output(page)).toContainText("open: bloķēts");
    await page.waitForTimeout(1000);
    await expect(page).toHaveURL(/localhost:3000\/compilo(\?|$)/);
    await expect(page.getByRole("heading", { name: "Vaibo Compilo" })).toBeVisible();
    await expect(output(page)).not.toContainText("slepens456");
    expect(popups).toBe(0);
  });

  test("Python un PHP netiek pie tīkla", async ({ page }) => {
    test.setTimeout(180_000);
    await pick(page, "Python");
    await typeCode(page, [
      "import js",
      "try:",
      '    r = js.XMLHttpRequest.new(); r.open("GET", "/api/profils", False); r.send(None)',
      '    print("py tīkls: atļauts", r.status)',
      "except Exception as e:",
      '    print("py tīkls: bloķēts")',
    ]);
    await runAndWait(page, 90_000);
    await expect(output(page)).toContainText("py tīkls: bloķēts");

    await pick(page, "PHP");
    await typeCode(page, [
      "<?php",
      '$r = @file_get_contents("http://localhost:3000/api/profils");',
      'echo $r === false ? "php tīkls: bloķēts" : "php tīkls: atļauts";',
    ]);
    await runAndWait(page, 90_000);
    await expect(output(page)).toContainText("php tīkls: bloķēts");
  });
});
