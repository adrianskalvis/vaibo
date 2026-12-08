import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 23: projektu iesniegšana līdz 3 dienā.
// Kļūda, ko atrada Adrians: pēc pirmā projekta logs palika stāvoklī "Iesniegts", un, atverot to vēlreiz,
// formas vairs nebija. Tests iesniedz 2 projektus pēc kārtas (ar loga aizvēršanu un ar "Iesniegt vēl vienu"),
// pārbauda dublikāta kļūdu un to, ka pēc trešā formas vairs nav un teksts pasaka par rītdienu.
test.describe.configure({ mode: "serial" });

const RUN = Date.now().toString(36);
const USER = `e2e-pr${RUN}`;
const SHOTS = "docs/screens/projekti";

// Bez iebraukšanas animācijas, lai ekrānuzņēmumos logs ir galīgajā vietā.
test.use({ reducedMotion: "reduce" });

async function signIn(page: Page, username: string): Promise<string> {
  await page.goto("/dev-login");
  await page.getByLabel("Segvārds").fill(username);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.getByRole("button", { name: "Web" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: "Tālāk" }).click();
  await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
  await page.getByRole("button", { name: "Pielīmēt" }).click();
  await page.waitForURL(/\/g\/[^/]+\/cats$/);
  return new URL(page.url()).pathname.split("/")[2];
}

async function fillShip(page: Page, title: string, repo: string): Promise<void> {
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Nosaukums").fill(title);
  await dialog.getByLabel("GitHub saite").fill(repo);
  await dialog.getByRole("button", { name: "Iesniegt", exact: true }).click();
}

test.afterAll(async () => {
  await cleanupTestUsers();
});

test("iesniedz 2 projektus pēc kārtas, dublikāts un dienas limits", async ({ page }) => {
  const slug = await signIn(page, USER);
  await page.goto(`/g/${slug}/projekti`);
  // Loga virsraksts mainās: "Iesniegt projektu", "Projekts iesniegts", "Šodien vairs nevar iesniegt".
  const dialog = page.getByRole("dialog");
  const shot = async (name: string) => {
    await page.screenshot({ path: `${SHOTS}/${name}-1440.png` });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({ path: `${SHOTS}/${name}-390.png` });
    await page.setViewportSize({ width: 1440, height: 900 });
  };

  // 1. projekts
  await page.getByRole("button", { name: "Iesniegt projektu" }).click();
  await expect(dialog.getByTestId("ships-left")).toHaveText("Šodien vēl vari iesniegt 3 no 3.");
  await expect(page.getByRole("dialog", { name: "Iesniegt projektu" })).toBeVisible();
  await shot("forma");
  await fillShip(page, `Pirmais ${RUN}`, `https://github.com/${USER}/pirmais`);
  await expect(page.getByRole("dialog", { name: "Projekts iesniegts" })).toBeVisible();
  await expect(dialog.getByText("Šodien vēl vari iesniegt 2 no 3.")).toBeVisible();
  await shot("iesniegts");

  // 2. projekts pēc loga aizvēršanas: tieši šis ceļš agrāk rādīja "Iesniegts" bez formas.
  await dialog.getByRole("button", { name: "Aizvērt" }).last().click();
  await expect(dialog).toBeHidden();
  await page.getByRole("button", { name: "Iesniegt projektu" }).click();
  await expect(dialog.getByLabel("Nosaukums")).toHaveValue("");
  await fillShip(page, `Otrais ${RUN}`, `https://github.com/${USER}/otrais`);
  await expect(dialog.getByText("Šodien vēl vari iesniegt 1 no 3.")).toBeVisible();

  // Tas pats repozitorijs otrreiz (ar lielajiem burtiem): kļūda pasaka iemeslu.
  await dialog.getByRole("button", { name: "Iesniegt vēl vienu" }).click();
  await fillShip(page, `Atkārtots ${RUN}`, `https://github.com/${USER}/Pirmais`);
  await expect(dialog.getByRole("alert")).toHaveText("Šis GitHub repozitorijs no tevis jau ir iesniegts. Iesniedz citu.");

  // 3. projekts: pēc tā "Iesniegt vēl vienu" vairs nav.
  await fillShip(page, `Trešais ${RUN}`, `https://github.com/${USER}/tresais`);
  await expect(dialog.getByText("Šodien jau ir iesniegti 3 projekti. Nākamo varēsi iesniegt rīt.")).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Iesniegt vēl vienu" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Aizvērt" }).last().click();

  // Visi 3 gaida apstiprinājumu kanālā.
  for (const title of ["Pirmais", "Otrais", "Trešais"]) {
    await expect(page.getByText(`${title} ${RUN}`)).toBeVisible();
  }

  // 4. reizi formas nav, teksts pasaka, kad var atkal.
  await page.reload();
  await page.getByRole("button", { name: "Iesniegt projektu" }).click();
  await expect(page.getByRole("dialog", { name: "Šodien vairs nevar iesniegt" })).toBeVisible();
  await expect(dialog.getByTestId("ships-left")).toHaveText("Šodien jau ir iesniegti 3 projekti. Nākamo varēsi iesniegt rīt.");
  await expect(dialog.getByLabel("Nosaukums")).toHaveCount(0);
  await expect(dialog.getByRole("button", { name: "Iesniegt", exact: true })).toHaveCount(0);
  await shot("limits");
});
