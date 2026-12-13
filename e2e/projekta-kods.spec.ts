import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";
import { connectDb } from "../scripts/demo/env";

// BACKLOG punkts 28: projekta lapa ar cilni "Kods". GitHub atbildes nāk no maketa (GITHUB_MOCK=1, lib/github/fixtures.ts):
// vaibo-demo/kosmosa-spele ir publisks repozitorijs, jebkurš cits vaibo-demo/* ir privāts vai neeksistē.
const RUN = Date.now().toString(36);
const USER = `e2e-pk${RUN}`;
const GAME = `Kosmosa spēle ${RUN}`;
const MISSING = `Slepenais ${RUN}`;
const SHOTS = "docs/screens/projekta-kods";
const MOBILE = { width: 390, height: 844 };
const DESKTOP = { width: 1440, height: 900 };

test.afterAll(async () => {
  await cleanupTestUsers();
});

async function shot(page: Page, name: string): Promise<void> {
  mkdirSync(SHOTS, { recursive: true });
  await page.setViewportSize(DESKTOP);
  await page.screenshot({ path: `${SHOTS}/${name}-1440.png` });
  await page.setViewportSize(MOBILE);
  await page.screenshot({ path: `${SHOTS}/${name}-390.png` });
  const width = await page.evaluate(() => document.documentElement.scrollWidth);
  expect(width).toBeLessThanOrEqual(MOBILE.width);
  await page.setViewportSize(DESKTOP);
}

async function submit(
  page: Page,
  slug: string,
  title: string,
  repo: string,
): Promise<void> {
  await page.goto(`/g/${slug}/projekti`);
  await page.getByRole("button", { name: "Iesniegt projektu" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nosaukums").fill(title);
  await dialog.getByLabel("GitHub saite").fill(repo);
  await dialog.getByRole("button", { name: "Iesniegt", exact: true }).click();
  await expect(
    page.getByRole("dialog", { name: "Projekts iesniegts" }),
  ).toBeVisible();
}

test("projekta kods: README, koks, rindas saite, kļūdas un viesis", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  let gameUrl = "";
  let missingUrl = "";
  await test.step("autors iesniedz 2 projektus, viens tiek apstiprināts", async () => {
    await page.goto("/dev-login");
    await page.getByLabel("Segvārds").fill(USER);
    await page.getByRole("button", { name: "Ienākt" }).click();
    await page.getByRole("button", { name: "Web" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page
      .getByRole("button", { name: /^Uzlikt: / })
      .first()
      .click();
    await page.getByRole("button", { name: "Pielīmēt" }).click();
    await page.waitForURL(/\/g\/[^/]+\/cats$/);
    const slug = new URL(page.url()).pathname.split("/")[2];

    await submit(
      page,
      slug,
      GAME,
      "https://github.com/vaibo-demo/kosmosa-spele",
    );
    await submit(page, slug, MISSING, "https://github.com/vaibo-demo/nav-tada");

    const db = await connectDb();
    try {
      const res = await db.query(
        "update ships set status = 'approved' where title = $1 returning id",
        [GAME],
      );
      expect(res.rowCount).toBe(1);
      gameUrl = `/projekts/${res.rows[0].id}`;
      const other = await db.query("select id from ships where title = $1", [
        MISSING,
      ]);
      missingUrl = `/projekts/${other.rows[0].id}`;
    } finally {
      await db.end();
    }

    // Kartītē "Kods" ved uz projekta lapu Vaibo, "Atvērt GitHub" uz repozitoriju.
    await page.goto(`/g/${slug}/projekti`);
    const card = page.locator("article").filter({ hasText: GAME });
    await expect(card.getByRole("link", { name: "Atvērt GitHub" })).toHaveAttribute(
      "href",
      "https://github.com/vaibo-demo/kosmosa-spele",
    );
    await card.getByRole("link", { name: "Kods" }).click();
    await page.waitForURL(`${gameUrl}?cilne=kods`);
    await expect(page.getByRole("link", { name: "Kods" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  await test.step("README ir noformēts teksts, HTML no README neizpildās", async () => {
    await page.goto(`${gameUrl}?cilne=kods`);
    const file = page.getByRole("region", { name: "README.md" });
    await expect(
      file.getByRole("heading", { name: "Kosmosa spēle" }),
    ).toBeVisible();
    await expect(file.getByRole("table")).toContainText("Kustēties");
    await expect(
      file.getByText("<script>window.__xss = 1</script>"),
    ).toBeVisible();
    await expect(file.getByRole("link", { name: "Spēlē šeit" })).toHaveCount(0);
    await expect(file.locator("script, img")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => (window as unknown as { __xss?: number }).__xss,
      ),
    ).toBeUndefined();
    await expect(page.getByRole("navigation", { name: "Faili" })).toContainText(
      "Faili (5)",
    );
    await shot(page, "readme");
  });

  await test.step("failu koks atver kodu, rindas saite iezīmē rindu", async () => {
    await page.goto(`${gameUrl}?cilne=kods`);
    const tree = page.getByRole("navigation", { name: "Faili" });
    await tree.getByText("src", { exact: true }).click();
    await tree.getByRole("link", { name: "game.js" }).click();
    await page.waitForURL(/fails=src%2Fgame\.js/);
    const file = page.getByRole("region", { name: "src/game.js" });
    await expect(file).toContainText("function spawnRock()");
    await expect(file.locator(".hljs-keyword").first()).toBeVisible();
    await expect(tree.getByRole("link", { name: "game.js" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(
      file.getByRole("link", { name: "Šo failu GitHub" }),
    ).toHaveAttribute(
      "href",
      "https://github.com/vaibo-demo/kosmosa-spele/blob/main/src/game.js",
    );

    await file.getByRole("link", { name: "13. rinda" }).click();
    await expect(page).toHaveURL(/#L13$/);
    await expect(page.locator("tr#L13")).toContainText("function update()");
    await expect(page.locator("tr:target")).toHaveAttribute("id", "L13");

    // Saite uz rindu no citas lapas: atveras fails ar iezīmētu rindu.
    await page.goto(`${gameUrl}?cilne=kods&fails=src%2Fgame.js#L9`);
    await expect(page.locator("tr:target")).toHaveAttribute("id", "L9");
    await expect(page.locator("tr#L9")).toBeInViewport();
    await shot(page, "kods");
  });

  await test.step("binārs fails, ceļš ar .. un neesošs fails rāda kļūdu", async () => {
    await page.goto(`${gameUrl}?cilne=kods&fails=assets%2Fkugis.png`);
    await expect(
      page.getByRole("status").filter({ hasText: "ko te parādīt nevar" }),
    ).toBeVisible();
    for (const bad of ["..%2F..%2Fetc%2Fpasswd", "nav%2Ftads.js"]) {
      await page.goto(`${gameUrl}?cilne=kods&fails=${bad}`);
      await expect(
        page
          .getByRole("status")
          .filter({ hasText: "Šāda faila repozitorijā nav." }),
      ).toBeVisible();
    }
  });

  await test.step("privāts vai neesošs repozitorijs rāda saprotamu kļūdu", async () => {
    await page.goto(`${missingUrl}?cilne=kods`);
    await expect(
      page.getByText("Gaida apstiprinājumu. Līdz tam projektu redzi tikai tu."),
    ).toBeVisible();
    await expect(
      page
        .getByRole("status")
        .filter({ hasText: "Repozitorijs nav atrasts vai ir privāts" }),
    ).toBeVisible();
    await shot(page, "privats");
  });

  await test.step("viesis redz apstiprināta projekta kodu, bet ne gaidoša projekta lapu", async () => {
    const context = await browser.newContext({ viewport: MOBILE });
    const page = await context.newPage();
    await page.goto(`${gameUrl}?cilne=kods`);
    await expect(
      page
        .getByRole("region", { name: "README.md" })
        .getByRole("heading", { name: "Kosmosa spēle" }),
    ).toBeVisible();
    // Telefonā koks ir aizvērts saraksts virs README.
    const files = page.locator("summary").filter({ hasText: "Faili (5)" });
    await expect(files).toBeVisible();
    await files.click();
    await expect(
      page
        .getByRole("navigation", { name: "Faili telefonā" })
        .getByRole("link", { name: "index.html" }),
    ).toBeVisible();
    const res = await page.goto(missingUrl);
    expect(res?.status()).toBe(404);
    await context.close();
  });
});
