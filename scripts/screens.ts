// Ekrānuzņēmumi 390 un 1440 px, tumšais un gaišais, uz docs/screens/.
// Palaišana: npm run dev (citā logā), tad npm run screens. Tikai dažas lapas: npm run screens -- / /balvas
import { mkdirSync } from "node:fs";
import { cleanupTestUsers } from "./test-cleanup";
import { chromium, type Browser, type Page } from "@playwright/test";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/screens";
const USER = "ekrana-kapteinis";
const WIDTHS = [390, 1440] as const;
const THEMES = ["dark", "light"] as const;
const SETTLE_MS = 1500;

const GUEST_PAGES = ["/", "/ienakt", "/atklat", "/g/vtdt-web/forums"];
const APP_PAGES = ["/g/vtdt-web/cats", "/g/vtdt-web/pasakumi", "/g/vtdt-web/projekti", "/balvas", "/vaibo-plus", "/mani-pasakumi", `/u/${USER}`];

const fileName = (path: string, width: number, theme: string, guest: boolean) =>
  `${OUT}/${guest ? "viesis" : "app"}${path.replaceAll("/", "_")}-${width}-${theme}.png`;

async function login(page: Page) {
  await page.goto(`${BASE}/dev-login`);
  await page.getByLabel("Segvārds").fill(USER);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.waitForLoadState("networkidle");
  // Jaunam lietotājam vispirms ienākšanas plūsma, tad pirmā uzlīme uz vāka.
  if (await page.getByRole("heading", { name: /Kas tev patīk/ }).isVisible()) {
    await page.getByRole("button", { name: "Web" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: "Iekšā", exact: true }).first().click();
    await page.getByRole("button", { name: "Esi iekšā" }).waitFor();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
    await page.getByRole("button", { name: "Pielīmēt" }).click();
    await page.waitForURL(/\/g\//);
  }
}

async function shoot(browser: Browser, paths: string[], guest: boolean) {
  for (const width of WIDTHS) {
    for (const theme of THEMES) {
      const context = await browser.newContext({
        viewport: { width, height: width < 600 ? 844 : 900 },
        locale: "lv-LV",
        timezoneId: "Europe/Riga",
        reducedMotion: "reduce",
      });
      await context.addCookies([{ name: "theme", value: theme, url: BASE }]);
      const page = await context.newPage();
      if (!guest) await login(page);
      for (const path of paths) {
        await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
        // Sākumlapas uzlīmes parādās pakāpeniski līdz ~1,2 s.
        await page.waitForTimeout(SETTLE_MS);
        await page.screenshot({ path: fileName(path, width, theme, guest), fullPage: true });
        console.log("ok", guest ? "viesis" : "app", path, width, theme);
      }
      await context.close();
    }
  }
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  const only = process.argv.slice(2);
  const pick = (list: string[]) => (only.length ? list.filter((p) => only.includes(p)) : list);
  const browser = await chromium.launch();
  try {
    await shoot(browser, pick(GUEST_PAGES), true);
    await shoot(browser, pick(APP_PAGES), false);
  } finally {
    await browser.close();
    console.log(`testa lietotāji izdzēsti: ${await cleanupTestUsers()}`);
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
