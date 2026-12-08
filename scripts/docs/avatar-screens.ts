// Dokumentācijas attēli 33 līdz 38 profila bildei (docs/dokumentacijai/IZMAINAS.md 9. nodaļa).
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/avatar-screens.ts
// Bilde tiek uzzīmēta pārlūkā (krāsu laukumi), augšupielāde iet uz īsto Supabase Storage.
import { chromium, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../test-cleanup";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const USER = "ekrana-kapteinis";
const SETTLE_MS = 800;

async function login(page: Page) {
  await page.goto(`${BASE}/dev-login`);
  await page.getByLabel("Segvārds").fill(USER);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.waitForLoadState("networkidle");
  if (await page.getByRole("heading", { name: /Kas tev patīk/ }).isVisible()) {
    await page.getByRole("button", { name: "Web" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
    await page.getByRole("button", { name: "Pielīmēt" }).click();
    await page.waitForURL(/\/g\//);
  }
}

async function shot(page: Page, n: number, name: string, width: number) {
  await page.waitForTimeout(SETTLE_MS);
  const file = `${OUT}/${String(n).padStart(2, "0")}-${name}-${width}.png`;
  await page.screenshot({ path: file });
  console.log("ok", file);
}

// 900 x 600 "foto": debesis, saule un kalns. Nomet uz pogas kā failu no darbvirsmas.
async function dropPicture(page: Page) {
  await page.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 900;
    c.height = 600;
    const ctx = c.getContext("2d")!;
    const sky = ctx.createLinearGradient(0, 0, 0, 600);
    sky.addColorStop(0, "#3b5bdb");
    sky.addColorStop(1, "#f59f00");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 900, 600);
    ctx.fillStyle = "#ffe066";
    ctx.beginPath();
    ctx.arc(450, 260, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#2b8a3e";
    ctx.beginPath();
    ctx.moveTo(0, 600);
    ctx.lineTo(300, 380);
    ctx.lineTo(560, 520);
    ctx.lineTo(900, 340);
    ctx.lineTo(900, 600);
    ctx.fill();
    const blob = await new Promise<Blob>((r) => c.toBlob((b) => r(b!), "image/jpeg", 0.92));
    const dt = new DataTransfer();
    dt.items.add(new File([blob], "kalni.jpg", { type: "image/jpeg" }));
    const target = document.querySelector('button[aria-label="Mainīt profila bildi"]')!;
    target.dispatchEvent(new DragEvent("drop", { dataTransfer: dt, bubbles: true, cancelable: true }));
  });
}

async function run() {
  const browser = await chromium.launch();
  try {
    for (const [i, width] of [390, 1440].entries()) {
      const context = await browser.newContext({
        viewport: { width, height: width < 600 ? 844 : 900 },
        locale: "lv-LV",
        timezoneId: "Europe/Riga",
        reducedMotion: "reduce",
      });
      await context.addCookies([{ name: "theme", value: "dark", url: BASE }]);
      const page = await context.newPage();
      await login(page);
      await page.goto(`${BASE}/u/${USER}`, { waitUntil: "networkidle" });

      await page.getByRole("button", { name: "Mainīt profila bildi" }).click();
      await page.getByRole("dialog", { name: "Profila bilde" }).waitFor();
      await shot(page, 33 + i, "avatars-izvele", width);
      await page.keyboard.press("Escape");
      await page.getByRole("dialog", { name: "Profila bilde" }).waitFor({ state: "hidden" });

      await dropPicture(page);
      const dialog = page.getByRole("dialog", { name: "Profila bilde" });
      await dialog.getByRole("group", { name: /Bildes izgriezums/ }).waitFor();
      await dialog.getByRole("button", { name: "Tuvināt" }).click();
      await shot(page, 35 + i, "avatars-apgriesana", width);
      await dialog.getByRole("button", { name: "Saglabāt bildi" }).click();
      await dialog.waitFor({ state: "hidden" });

      await page.goto(`${BASE}/g/vtdt-web/cats`, { waitUntil: "networkidle" });
      const join = page.getByRole("button", { name: "Iekšā", exact: true });
      if (await join.first().isVisible()) await join.first().click();
      // Ziņu sūta tikai pirmajā platumā, otrajā tā jau ir čatā.
      if (i === 0) {
        await page.getByLabel(/Ziņa kanālā/).fill("Jaunā bilde vietā");
        await page.getByRole("button", { name: "Sūtīt", exact: true }).click();
      }
      await page.locator("ol img[src*='/avatars/']").last().waitFor();
      await shot(page, 37 + i, "avatars-cats", width);
      await context.close();
    }
  } finally {
    await browser.close();
    await cleanupTestUsers();
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
