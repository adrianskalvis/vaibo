import { test } from "node:test";
import assert from "node:assert/strict";
import { PLAIN_TEXT, downloadUrl, languageFor, previewKind, safeMarkdownHref } from "./preview";

test("previewKind izvēlas skatītāju pēc servera tipa un paplašinājuma", () => {
  assert.equal(previewKind("image/png", "a.png"), "image");
  assert.equal(previewKind("application/pdf", "darbs.pdf"), "pdf");
  assert.equal(previewKind("text/plain", "README.md"), "markdown");
  assert.equal(previewKind("text/plain", "main.py"), "code");
  assert.equal(previewKind("text/plain", "index.html"), "code");
  assert.equal(previewKind("application/json", "dati.json"), "code");
  assert.equal(previewKind("video/mp4", "klips.mp4"), "video");
  assert.equal(previewKind("audio/mpeg", "dziesma.mp3"), "audio");
  assert.equal(previewKind("application/zip", "projekts.zip"), "none");
});

test("HTML fails ir kods ar xml izcelšanu, nezināms paplašinājums ir teksts bez minēšanas", () => {
  assert.equal(languageFor("index.html"), "xml");
  assert.equal(languageFor("main.py"), "python");
  assert.equal(languageFor("config.yml"), PLAIN_TEXT);
  assert.equal(languageFor("piezimes.txt"), PLAIN_TEXT);
  assert.equal(languageFor("liels.py", 300_000), PLAIN_TEXT);
});

test("downloadUrl pieliek download ar nosaukumu un saglabā parakstu", () => {
  const url = "https://x.supabase.co/storage/v1/object/sign/attachments/a/b/c.md?token=abc.def";
  const out = new URL(downloadUrl(url, "Mans README.md"));
  assert.equal(out.searchParams.get("token"), "abc.def");
  assert.equal(out.searchParams.get("download"), "Mans README.md");
  assert.equal(out.pathname, "/storage/v1/object/sign/attachments/a/b/c.md");
});

test("safeMarkdownHref atļauj tikai https un mailto", () => {
  assert.equal(safeMarkdownHref("http://vaibo.lv/"), null);
  assert.equal(safeMarkdownHref("https://vaibo.lv/"), "https://vaibo.lv/");
  assert.equal(safeMarkdownHref("mailto:a@b.lv"), "mailto:a@b.lv");
  assert.equal(safeMarkdownHref("javascript:alert(1)"), null);
  assert.equal(safeMarkdownHref("JaVaScRiPt:alert(1)"), null);
  assert.equal(safeMarkdownHref("data:text/html,<script>1</script>"), null);
  assert.equal(safeMarkdownHref("/relativa"), null);
  assert.equal(safeMarkdownHref(undefined), null);
});
