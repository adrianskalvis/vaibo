import { expect, test, type Page } from "@playwright/test";

// BACKLOG punkts 7: Vaibo+ lapa kā garš stāsts. Viesis atver lapu, pataustīt var visus 9 priekšskatījumus,
// sadaļu josla pasvītro aktīvo sadaļu, un lipīgā josla ar abām pogām ir redzama visu laiku.

async function perk(page: Page, id: string) {
  const card = page.locator(`[data-perk="${id}"]`);
  await card.scrollIntoViewIfNeeded();
  return card;
}

for (const width of [390, 1440]) {
  test(`Vaibo+ stāsts ${width} px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto("/vaibo-plus");

    // Sadaļu josla un ievads ar abām pogām
    const nav = page.getByRole("navigation", { name: "Vaibo+ sadaļas" });
    for (const label of ["Sākums", "Jaunumi", "Labākais", "Plāns", "Salīdzini"]) await expect(nav.getByRole("link", { name: label })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Sākums" })).toHaveAttribute("aria-current", "true");
    // Lipīgā josla parādās tikai tad, kad ievada pogas ir ārpus ekrāna
    const sticky = page.getByTestId("plus-sticky");
    await expect(page.locator("#plus-hero-actions").getByRole("link", { name: "Ieslēgt" })).toBeInViewport();
    await expect(sticky).toHaveAttribute("data-shown", "false");

    // 1. Profila kartīte
    const profile = page.getByRole("radiogroup", { name: "Profila skats" });
    await profile.getByRole("radio", { name: "Bez Vaibo+" }).click();
    await expect(page.getByRole("img", { name: "Vāks bez Vaibo+" })).toBeVisible();

    // 2. Holo uzlīme
    const holo = await perk(page, "holo");
    await holo.getByRole("radio", { name: "Bez Vaibo+" }).click();
    await expect(holo.getByText("Parasta uzlīme, bez atspīduma.")).toBeVisible();

    // 3. Kustīgs avatārs
    const avatar = await perk(page, "avatar");
    await avatar.getByRole("button", { name: "Pieskarties avatāram" }).click();
    await expect(avatar.getByText("Pieskaries vēlreiz.")).toBeVisible();

    // Sadaļu josla pārslīd uz "Jaunumi"
    await expect(nav.getByRole("link", { name: "Jaunumi" })).toHaveAttribute("aria-current", "true");

    // 4. Vārda krāsa
    const name = await perk(page, "name");
    await expect(name.getByTestId("plus-my-name")).toHaveAttribute("data-plus", "true");
    await name.getByRole("radio", { name: "Bez Vaibo+" }).click();
    await expect(name.getByTestId("plus-my-name")).toHaveAttribute("data-plus", "false");
    await expect(sticky).toHaveAttribute("data-shown", "true");
    await expect(sticky.getByRole("link", { name: "Ieslēgt" })).toBeInViewport();
    await expect(sticky.getByRole("link", { name: "Uzdāvināt" })).toBeInViewport();

    // 5. Vāka fons
    const cover = await perk(page, "cover");
    await cover.getByRole("radio", { name: "Zāle" }).click();
    await expect(cover.getByText("Zāle ir visiem.")).toBeVisible();
    await cover.getByRole("radio", { name: "Ogle, tikai ar Vaibo+" }).click();
    await expect(cover.getByText("Ogle ir tikai ar Vaibo+.")).toBeVisible();

    // 6. Pasākums 24 h agrāk: 10 h līdz atvēršanai, Vaibo+ var, pārējie ne
    const early = await perk(page, "early");
    await early.getByRole("slider").fill("38");
    await expect(early.getByText("Līdz atvēršanai visiem: 10 h")).toBeVisible();
    await expect(early.getByText("Pieteikties")).toHaveCount(1);
    await expect(early.getByText("Vēl ciet")).toHaveCount(1);

    // 7. Izloze: 2 dalības, 2 un 4 biļetes
    const tickets = await perk(page, "tickets");
    await tickets.getByRole("button", { name: "Piedalīties" }).click();
    await tickets.getByRole("button", { name: "Piedalīties" }).click();
    await expect(tickets.getByTestId("tickets-Bez Vaibo+")).toHaveText("2 biļetes");
    await expect(tickets.getByTestId("tickets-Ar Vaibo+")).toHaveText("4 biļetes");

    // 8. Faili: 30 MB neiet bez Vaibo+, iet ar
    const files = await perk(page, "files");
    await files.getByRole("slider").fill("30");
    await expect(files.getByText("par lielu")).toHaveCount(1);
    await expect(files.getByText("iet", { exact: true })).toHaveCount(1);

    // 9. Spēļu vietas: bez Vaibo+ 3
    const games = await perk(page, "games");
    await games.getByRole("radio", { name: "Bez Vaibo+" }).click();
    await games.getByRole("button", { name: "Publicēt spēli" }).click();
    await expect(games.getByText("Visas 3 vietas aizņemtas.")).toBeVisible();
    await expect(games.getByRole("button", { name: "Publicēt spēli" })).toBeDisabled();

    // Plāns un salīdzinājums
    await nav.getByRole("link", { name: "Plāns" }).click();
    await expect(page.getByRole("heading", { name: "Mēnesī" })).toBeInViewport();
    await expect(page.getByText("24,99 €").first()).toBeVisible();
    await nav.getByRole("link", { name: "Salīdzini" }).click();
    await expect(nav.getByRole("link", { name: "Salīdzini" })).toHaveAttribute("aria-current", "true");
    await expect(page.getByRole("table", { name: "Bez un ar Vaibo+" }).getByRole("row")).toHaveCount(12);

    // Lipīgā josla joprojām ekrānā, "Uzdāvināt" ved uz dāvanu bloku
    await sticky.getByRole("link", { name: "Uzdāvināt" }).click();
    await expect(page.getByText("Uzdāvini draugam", { exact: true })).toBeInViewport();
    await expect(sticky).toBeInViewport();

    // Lapa nav platāka par ekrānu
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });
}
