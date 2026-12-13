import { expect, test } from "@playwright/test";

// BACKLOG punkts 34: pārejas laikā uzreiz ir ielādes stāvoklis (josla augšā), un tas pazūd, kad lapa ir atvērta.
// Servera atbildi pārejai (RSC pieprasījums ar _rsc) testā aizkavē, lai josla noteikti paspēj parādīties.
const RSC_DELAY_MS = 1500;

test("josla parādās pēc klikšķa uz saites un pazūd, kad jaunā lapa atvērta", async ({ page }) => {
  await page.goto("/atklat");
  const link = page.locator('a[href^="/g/"]:visible').first();
  await expect(link).toBeVisible();
  const href = await link.getAttribute("href");

  await page.route(/[?&]_rsc=/, async (route) => {
    if (route.request().headers()["next-router-prefetch"]) return route.continue();
    await new Promise((resolve) => setTimeout(resolve, RSC_DELAY_MS));
    await route.continue();
  });
  await link.click();
  const bar = page.getByRole("progressbar", { name: "Ielādē lapu" });
  await expect(bar).toBeVisible();
  // Grupas saite var pāradresēt uz citu kanālu, tāpēc salīdzina tikai /g/<grupa>.
  const groupPrefix = (href ?? "").split("/").slice(0, 3).join("/");
  await page.waitForURL((url) => url.pathname.startsWith(groupPrefix));
  await expect(bar).toBeHidden();
});

test("klikšķis uz tās pašas lapas saites joslu neieslēdz", async ({ page }) => {
  await page.goto("/atklat");
  await page.evaluate(() => {
    const a = document.createElement("a");
    a.href = window.location.pathname;
    a.textContent = "Šī pati lapa";
    a.addEventListener("click", (e) => e.preventDefault());
    document.body.prepend(a);
  });
  await page.getByText("Šī pati lapa").click();
  await page.waitForTimeout(300);
  await expect(page.getByRole("progressbar", { name: "Ielādē lapu" })).toHaveCount(0);
});

test("saite ar aria-haspopup (profila kartīte) joslu neieslēdz", async ({ page }) => {
  await page.goto("/atklat");
  await page.evaluate(() => {
    const a = document.createElement("a");
    a.href = "/u/kads-cits";
    a.textContent = "Kartīte";
    a.setAttribute("aria-haspopup", "dialog");
    a.addEventListener("click", (e) => e.preventDefault());
    document.body.prepend(a);
  });
  await page.getByText("Kartīte", { exact: true }).click();
  await page.waitForTimeout(300);
  await expect(page.getByRole("progressbar", { name: "Ielādē lapu" })).toHaveCount(0);
});
