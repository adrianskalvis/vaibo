import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";
import { connectDb } from "../scripts/demo/env";

// BACKLOG punkts 4: GIF čatā un foruma atbildē ar GIPHY maketu.
// Pārlūka pieprasījumi uz /api/gif un media.giphy.com ir aizstāti. Serveris GIPHY nesauc,
// jo testa GIF jau ir pārbaudīto tabulā giphy_gifs (tā lib/giphy.ts vetGif izlaiž tīkla pārbaudi).
const username = `e2e-g${Date.now().toString(36)}`;
const FIXTURES = [
  { id: "e2eFixtureGifKods", title: "Programmētājs raksta kodu", width: 320, height: 180 },
  { id: "e2eFixtureGifKakis", title: "Kaķis pie klaviatūras", width: 240, height: 240 },
];
// 1x1 caurspīdīgs GIF: tīkls nav vajadzīgs.
const PIXEL = Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64");

test.beforeAll(async () => {
  const db = await connectDb();
  try {
    for (const g of FIXTURES) {
      await db.query(
        "insert into giphy_gifs (id, title, width, height, rating) values ($1, $2, $3, $4, 'g') on conflict (id) do nothing",
        [g.id, g.title, g.width, g.height],
      );
    }
  } finally {
    await db.end();
  }
});

test.afterAll(async () => {
  // Vispirms lietotāji (kaskādē viņu ziņas un atbildes), tad testa GIF, uz kuriem tās norādīja.
  await cleanupTestUsers();
  const db = await connectDb();
  try {
    await db.query("delete from giphy_gifs where id = any($1::text[])", [FIXTURES.map((g) => g.id)]);
  } finally {
    await db.end();
  }
});

async function mockGiphy(page: Page, mode: "ok" | "disabled" = "ok"): Promise<string[]> {
  const queries: string[] = [];
  await page.unroute("**/api/gif**");
  await page.route("**/api/gif**", async (route) => {
    queries.push(new URL(route.request().url()).search);
    if (mode === "disabled") {
      return route.fulfill({ status: 503, json: { ok: false, error: "GIF vēl nav pieslēgti.", disabled: true } });
    }
    return route.fulfill({ json: { ok: true, data: FIXTURES } });
  });
  await page.route("https://media.giphy.com/**", (route) => route.fulfill({ body: PIXEL, contentType: "image/gif" }));
  return queries;
}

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

test("GIF čatā un foruma atbildē: kategorija, meklēšana, nosūtīšana", async ({ page }) => {
  await signIn(page);

  await test.step("bez atslēgas izvēlne saka, ka GIF nav pieslēgti", async () => {
    await mockGiphy(page, "disabled");
    await page.getByRole("button", { name: "Sūtīt GIF" }).click();
    const dialog = page.getByRole("dialog", { name: "Sūtīt GIF" });
    await expect(dialog.getByText("GIF vēl nav pieslēgti.")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  const queries = await mockGiphy(page);

  await test.step("kategorija Kods un meklēšana sūta pieprasījumu uz /api/gif", async () => {
    await page.getByRole("button", { name: "Sūtīt GIF" }).click();
    const dialog = page.getByRole("dialog", { name: "Sūtīt GIF" });
    await expect(dialog.getByRole("button", { name: FIXTURES[0].title })).toBeVisible();
    await dialog.getByRole("button", { name: "Kods", exact: true }).click();
    await expect(dialog.getByRole("button", { name: "Kods", exact: true })).toHaveAttribute("aria-pressed", "true");
    await dialog.getByLabel("Meklēt GIF").fill("deploy");
    await expect.poll(() => queries.some((q) => q.includes("q=deploy"))).toBe(true);
    expect(queries.some((q) => q.includes("kategorija=kods"))).toBe(true);
    await dialog.getByRole("button", { name: FIXTURES[0].title }).click();
    await expect(dialog).toBeHidden();
  });

  await test.step("GIF ir čatā un paliek pēc pārlādes", async () => {
    const gif = page.locator("ol").getByRole("img", { name: FIXTURES[0].title });
    await expect(gif).toBeVisible();
    await expect(gif).toHaveAttribute("src", `https://media.giphy.com/media/${FIXTURES[0].id}/200.webp`);
    await page.reload();
    await expect(page.locator("ol").getByRole("img", { name: FIXTURES[0].title })).toBeVisible();
  });

  await test.step("foruma atbilde tikai ar GIF", async () => {
    const forumClub = "/g/vtdt-web";
    await page.goto(`${forumClub}/forums`);
    const join = page.getByRole("button", { name: "Iekšā", exact: true }).first();
    if (await join.isVisible()) {
      await join.click();
      await expect(page.getByRole("button", { name: "Jauna tēma" })).toBeVisible();
    }
    // Tēmas nāk no demo datiem (npm run demo:seed).
    await page.locator(`a[href^="${forumClub}/forums/"]`).first().click();
    const answer = page.getByRole("button", { name: "Atbildēt" });
    await expect(answer).toBeDisabled();
    await page.getByRole("button", { name: "Pievienot GIF" }).click();
    await page.getByRole("dialog", { name: "Pievienot GIF" }).getByRole("button", { name: FIXTURES[1].title }).click();
    await expect(page.getByRole("button", { name: "Noņemt GIF" })).toBeVisible();
    await answer.click();
    // Atbildes ir rakstā (article). Biedru joslā arī ir saraksts ar segvārdu.
    const reply = page.locator("article ol > li").filter({ has: page.getByRole("link", { name: username }) }).last();
    await expect(reply.getByRole("img", { name: FIXTURES[1].title })).toBeVisible();
    await expect(page.getByRole("button", { name: "Noņemt GIF" })).toBeHidden();
  });
});
