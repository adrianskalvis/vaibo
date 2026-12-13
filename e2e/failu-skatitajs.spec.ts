import { expect, test, type Page } from "@playwright/test";
import { cleanupTestUsers } from "../scripts/test-cleanup";

// BACKLOG punkts 27: failu skatītājs virs lapas. Faili iet uz īstu Supabase Storage, skatītājs tos ielādē
// ar parakstīto saiti. Drošība: skripts Markdown un HTML failā netiek izpildīts un nenonāk lapā kā elements.
const username = `e2e-v${Date.now().toString(36)}`;

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAEHRFWHRDb21tZW50AFJpZ2EsIExW81EdagAAABBJREFUeJxj+B9VBUQMEAoANTYHTXqS6jAAAAAASUVORK5CYII=",
  "base64",
);

const README = [
  "# Mans projekts",
  "",
  "Spēle ar **canvas** un `requestAnimationFrame`.",
  "",
  "| Taustiņš | Darbība |",
  "|---|---|",
  "| Bultiņas | Kustība |",
  "",
  "<script>window.__xss = 'script'</script>",
  "",
  '<img src="x" onerror="window.__xss = \'img\'">',
  "",
  "[nospied mani](javascript:window.__xss='link')",
  "",
  "```js",
  "console.log('sveiks');",
  "```",
  "",
].join("\n");

const HTML = "<h1>Virsraksts no HTML</h1>\n<script>window.__xss = 'html'</script>\n";

// Viena lapa ar tekstu. xref nobīdes aprēķinātas, lai pdf.js failu nolasa bez labošanas.
function onePagePdf(): Buffer {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 200] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    "<< /Length 44 >>\nstream\nBT /F1 24 Tf 40 100 Td (Vaibo PDF) Tj ET\nendstream",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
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

const xssFlag = (page: Page) => page.evaluate(() => (window as unknown as { __xss?: string }).__xss);

test.afterAll(async () => {
  await cleanupTestUsers();
});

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

// Kanālā jau var būt demo fails ar tādu pašu nosaukumu (README.md), tāpēc gaida, līdz parādās viens jauns.
async function sendAndOpen(page: Page, file: { name: string; mimeType: string; buffer: Buffer }, label: string) {
  // Čats straumējas aiz Suspense (punkts 34): skaita tikai tad, kad čata saraksts un lauks ir lapā.
  await page.getByTestId("chat-file-input").waitFor({ state: "attached" });
  const buttons = page.locator("ol").first().getByRole("button", { name: label, exact: true });
  const before = await buttons.count();
  await page.getByTestId("chat-file-input").setInputFiles(file);
  await expect(page.getByTestId("attachment-draft")).toBeVisible();
  await page.getByRole("button", { name: "Sūtīt", exact: true }).click();
  await expect(buttons).toHaveCount(before + 1);
  await buttons.last().click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByTestId("file-viewer")).toBeVisible();
  return dialog;
}

test("failu skatītājs: Markdown, Python, PNG, PDF un HTML kā kods", async ({ page }) => {
  await signIn(page);

  await test.step("README.md ir noformēts teksts, skripts netiek izpildīts", async () => {
    const dialog = await sendAndOpen(page, { name: "README.md", mimeType: "text/markdown", buffer: Buffer.from(README) }, "Atvērt README.md");
    const md = dialog.getByTestId("markdown-view");
    await expect(md.getByRole("heading", { name: "Mans projekts" })).toBeVisible();
    await expect(md.getByRole("table")).toBeVisible();
    await expect(md.getByRole("button", { name: "Kopēt kodu" })).toBeVisible();
    // HTML no faila ir redzams kā teksts, bet lapā nav ne <script>, ne <img>.
    await expect(md.getByText("<script>window.__xss = 'script'</script>")).toBeVisible();
    await expect(md.locator("script")).toHaveCount(0);
    await expect(md.locator("img")).toHaveCount(0);
    // javascript: saite ir parasts teksts.
    await expect(md.getByText("nospied mani")).toBeVisible();
    await expect(md.getByRole("link", { name: "nospied mani" })).toHaveCount(0);
    await md.getByText("nospied mani").click();
    expect(await xssFlag(page)).toBeUndefined();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  await test.step("main.py ir izcelts kods ar Kopēt, Lejupielādēt un Atvērt jaunā cilnē", async () => {
    const dialog = await sendAndOpen(page, { name: "main.py", mimeType: "text/x-python", buffer: Buffer.from("def sveiki(vards):\n    return f'Sveiks, {vards}'\n") }, "Atvērt main.py");
    await expect(dialog.locator(".hljs-keyword").first()).toHaveText("def");
    await expect(dialog.getByRole("button", { name: "Kopēt kodu" })).toBeVisible();
    await expect(dialog.getByRole("link", { name: "Lejupielādēt" })).toHaveAttribute("href", /[?&]download=main\.py/);
    await expect(dialog.getByRole("link", { name: "Atvērt jaunā cilnē" })).toHaveAttribute("href", /\/storage\/v1\/object\/sign\/attachments\//);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  await test.step("PNG atveras ar tuvināšanu", async () => {
    const dialog = await sendAndOpen(page, { name: "foto.png", mimeType: "image/png", buffer: PNG }, "Atvērt attēlu foto.png");
    const img = dialog.getByRole("img", { name: "foto.png" });
    await expect(img).toBeVisible();
    await expect.poll(() => img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth)).toBeGreaterThan(0);
    await expect(dialog.getByTestId("image-zoom")).toHaveText("100%");
    await dialog.getByRole("button", { name: "Tuvināt" }).click();
    await expect(dialog.getByTestId("image-zoom")).toHaveText("150%");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  await test.step("PDF ir lapa uz canvas", async () => {
    const dialog = await sendAndOpen(page, { name: "darbs.pdf", mimeType: "application/pdf", buffer: onePagePdf() }, "Atvērt darbs.pdf");
    await expect(dialog.getByTestId("pdf-pages")).toHaveText("1 lapa");
    const canvas = dialog.getByRole("img", { name: "1. lapa" });
    await expect(canvas).toBeVisible();
    // Lapa tiešām uzzīmēta: uz canvas ir tumši pikseļi (teksts "Vaibo PDF").
    await expect
      .poll(() =>
        canvas.evaluate((el: HTMLCanvasElement) => {
          const data = el.getContext("2d")?.getImageData(0, 0, el.width, el.height).data ?? [];
          for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 0 && data[i] < 128) return true;
          return false;
        }),
      )
      .toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  await test.step("saite derīga 15 minūtes, novecojusi saite tiek pārparakstīta", async () => {
    const dialog = await sendAndOpen(page, { name: "saite.txt", mimeType: "text/plain", buffer: Buffer.from("teksts\n") }, "Atvērt saite.txt");
    const link = dialog.getByRole("link", { name: "Atvērt jaunā cilnē" });
    const first = (await link.getAttribute("href")) ?? "";
    const exp = JSON.parse(Buffer.from(new URL(first).searchParams.get("token")!.split(".")[1], "base64url").toString()).exp as number;
    expect(exp * 1000 - Date.now()).toBeLessThanOrEqual(16 * 60 * 1000);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    // Pārlūka pulkstenis 20 minūtes uz priekšu: atverot skatītāju, saite tiek parakstīta no jauna.
    await page.evaluate(() => {
      const w = window as unknown as { __realNow?: () => number };
      w.__realNow = Date.now.bind(Date);
      Date.now = () => w.__realNow!() + 20 * 60 * 1000;
    });
    const resign = page.waitForRequest((r) => r.url().includes("/storage/v1/object/sign/attachments/") && r.method() === "POST");
    await page.locator("ol").first().getByRole("button", { name: "Atvērt saite.txt", exact: true }).last().click();
    await resign;
    await expect(dialog.getByTestId("file-viewer")).toBeVisible();
    await expect(link).not.toHaveAttribute("href", first);
    await expect(dialog.getByText("teksts")).toBeVisible();
    await page.evaluate(() => {
      Date.now = (window as unknown as { __realNow: () => number }).__realNow;
    });
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  await test.step("HTML fails ir kods, netiek izpildīts", async () => {
    const dialog = await sendAndOpen(page, { name: "index.html", mimeType: "text/html", buffer: Buffer.from(HTML) }, "Atvērt index.html");
    await expect(dialog.getByText("Virsraksts no HTML").first()).toBeVisible();
    await expect(dialog.getByRole("heading", { name: "Virsraksts no HTML" })).toHaveCount(0);
    await expect(dialog.locator("pre script")).toHaveCount(0);
    expect(await xssFlag(page)).toBeUndefined();
    await page.keyboard.press("Escape");
  });
});
