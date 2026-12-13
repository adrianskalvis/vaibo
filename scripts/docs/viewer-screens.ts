// Dokumentācijas attēli 125 līdz 136 failu skatītājam (133 līdz 136 gaišajā režīmā) (docs/dokumentacijai/IZMAINAS.md 23. nodaļa, BACKLOG punkts 27).
// Palaišana: npm run dev (citā logā), tad npx tsx scripts/docs/viewer-screens.ts
// Nelaist vienlaikus ar e2e: abi tīra testa lietotājus. README, main.py un attēls ir demo faili.
// PDF augšupielādē ekrānu lietotājs grupā vtdt-web, tīrīšana to izdzēš kopā ar lietotāju.
import { chromium, type Browser, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../test-cleanup";

const BASE = process.env.SCREENS_BASE ?? "http://localhost:3000";
const OUT = "docs/dokumentacijai/atteli";
const USER = "ekrana-kapteinis";
const SETTLE_MS = 900;

// Viena lapa ar standarta fontiem (tajos nav garumzīmju, tāpēc teksts bez tām). xref nobīdes aprēķinātas.
function cheatSheetPdf(): Buffer {
  const code = ["for i in range(5):", "    print(i * i)", "skaitli = [3, 1, 2]", "skaitli.sort()", "print(sum(skaitli))"];
  const text = [
    "BT /F1 22 Tf 48 340 Td (Python: cikli un saraksti) Tj ET",
    ...code.map((line, i) => `BT /F2 13 Tf 48 ${290 - i * 30} Td (${line}) Tj ET`),
  ].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 400] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>",
    `<< /Length ${text.length} >>\nstream\n${text}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>",
  ];
  let out = "%PDF-1.4\n";
  const offsets: number[] = [];
  objects.forEach((body, i) => {
    offsets.push(out.length);
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((o) => `${String(o).padStart(10, "0")} 00000 n \n`).join("");
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}

async function login(page: Page) {
  await page.goto(`${BASE}/dev-login`);
  await page.getByLabel("Segvārds").fill(USER);
  await page.getByRole("button", { name: "Ienākt" }).click();
  await page.waitForURL(/\/(ienakt\/sakums|g\/|sakums)/);
  await page.waitForLoadState("networkidle");
  if (page.url().includes("sakums")) {
    await page.getByRole("heading", { name: /Kas tev patīk/ }).waitFor();
    await page.getByRole("button", { name: "Web" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: "Tālāk" }).click();
    await page.getByRole("button", { name: /^Uzlikt: / }).first().click();
    await page.getByRole("button", { name: "Pielīmēt" }).click();
    await page.waitForURL(/\/g\//);
  }
}

async function openChat(page: Page, slug: string) {
  await page.goto(`${BASE}/g/${slug}/cats`, { waitUntil: "networkidle" });
  const join = page.getByRole("button", { name: "Iekšā", exact: true });
  if (await join.first().isVisible()) {
    await join.first().click();
    await page.getByRole("textbox", { name: /^Ziņa kanālā / }).waitFor();
  }
}

async function openFile(page: Page, label: string) {
  const button = page.locator("ol").first().getByRole("button", { name: label, exact: true }).last();
  await button.scrollIntoViewIfNeeded();
  await button.click();
  await page.getByTestId("file-viewer").waitFor();
}

async function shot(page: Page, n: number, name: string, width: number) {
  await page.waitForTimeout(SETTLE_MS);
  const file = `${OUT}/${n}-${name}-${width}.png`;
  await page.screenshot({ path: file });
  console.log("ok", file);
  await page.keyboard.press("Escape");
  await page.getByTestId("file-viewer").waitFor({ state: "detached" });
}

async function uploadPdf(page: Page) {
  const buttons = page.locator("ol").first().getByRole("button", { name: "Atvērt python-cikli.pdf", exact: true });
  if ((await buttons.count()) > 0) return;
  await page.getByTestId("chat-file-input").setInputFiles({ name: "python-cikli.pdf", mimeType: "application/pdf", buffer: cheatSheetPdf() });
  await page.getByTestId("attachment-draft").waitFor();
  await page.getByRole("textbox", { name: /^Ziņa kanālā / }).fill("Špikeris par cikliem, ja kādam noder");
  await page.getByRole("button", { name: "Sūtīt", exact: true }).click();
  await buttons.first().waitFor();
}

async function newPage(browser: Browser, width: number, theme: "dark" | "light") {
  const phone = width < 600;
  const context = await browser.newContext({
    viewport: { width, height: phone ? 844 : 900 },
    locale: "lv-LV",
    timezoneId: "Europe/Riga",
    reducedMotion: "reduce",
    hasTouch: phone,
    isMobile: phone,
  });
  await context.addCookies([{ name: "theme", value: theme, url: BASE }]);
  const page = await context.newPage();
  await login(page);
  return { context, page };
}

// Gaišais režīms: Markdown un PDF (balta lapa uz gaišas virsmas), dizaina-qa prasība.
async function lightPass(browser: Browser) {
  for (const [i, width] of [390, 1440].entries()) {
    const { context, page } = await newPage(browser, width, "light");
    await openChat(page, "vaibo");
    await openFile(page, "Atvērt README.md");
    await page.getByTestId("markdown-view").getByRole("heading").first().waitFor();
    await shot(page, 133 + i, "skatitajs-markdown-gaiss", width);
    await openChat(page, "vtdt-web");
    await openFile(page, "Atvērt python-cikli.pdf");
    await page.getByTestId("pdf-pages").waitFor();
    await shot(page, 135 + i, "skatitajs-pdf-gaiss", width);
    await context.close();
  }
}

async function run() {
  const browser = await chromium.launch();
  try {
    for (const [i, width] of [390, 1440].entries()) {
      const { context, page } = await newPage(browser, width, "dark");

      await openChat(page, "vaibo");
      await openFile(page, "Atvērt README.md");
      await page.getByTestId("markdown-view").getByRole("heading").first().waitFor();
      await shot(page, 125 + i, "skatitajs-markdown", width);

      await openChat(page, "python-pirmie-soli");
      await openFile(page, "Atvērt main.py");
      await page.locator(".hljs-keyword").first().waitFor();
      await shot(page, 127 + i, "skatitajs-kods", width);

      await openChat(page, "vtdt-web");
      await openFile(page, "Atvērt attēlu lapas-skice.png");
      await page.getByRole("button", { name: "Tuvināt" }).click();
      await shot(page, 129 + i, "skatitajs-attels", width);

      await uploadPdf(page);
      await openFile(page, "Atvērt python-cikli.pdf");
      await page.getByTestId("pdf-pages").waitFor();
      await shot(page, 131 + i, "skatitajs-pdf", width);
      await context.close();
    }
    await lightPass(browser);
  } finally {
    await browser.close();
    await cleanupTestUsers();
  }
}

run().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
