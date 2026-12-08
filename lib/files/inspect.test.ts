import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanFileName, hasExif, imageBox, nameForMime, parseAttachmentPath, sniffMime } from "./inspect";

const bytes = (...parts: Array<number[] | string>): Uint8Array =>
  Uint8Array.from(parts.flatMap((p) => (typeof p === "string" ? [...p].map((c) => c.charCodeAt(0)) : p)));

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const pngChunk = (type: string, len = 0) => [...[0, 0, 0, len], ...[...type].map((c) => c.charCodeAt(0)), ...new Array(len + 4).fill(0)];

test("sniffMime nosaka attēlu tipu pēc baitiem, ne pēc nosaukuma", () => {
  assert.equal(sniffMime(bytes(PNG_SIG, pngChunk("IHDR", 13)), "bilde.jpg"), "image/png");
  assert.equal(sniffMime(bytes([0xff, 0xd8, 0xff, 0xe0]), "x.png"), "image/jpeg");
  assert.equal(sniffMime(bytes("GIF89a"), "a.gif"), "image/gif");
  assert.equal(sniffMime(bytes("RIFF", [0, 0, 0, 0], "WEBP"), "a.webp"), "image/webp");
  assert.equal(sniffMime(bytes("%PDF-1.7"), "darbs.pdf"), "application/pdf");
  assert.equal(sniffMime(bytes([0x50, 0x4b, 0x03, 0x04]), "projekts.zip"), "application/zip");
});

test("sniffMime teksta failus pieņem tikai ar zināmu paplašinājumu", () => {
  assert.equal(sniffMime(bytes("print('sveiks')"), "main.py"), "text/plain");
  assert.equal(sniffMime(bytes("<h1>Sveiks</h1>"), "index.html"), "text/plain");
  assert.equal(sniffMime(bytes('{"a":1}'), "dati.json"), "application/json");
  assert.equal(sniffMime(bytes("MZ"), "virus.exe"), null);
  assert.equal(sniffMime(bytes("echo"), "run.bat"), null);
  assert.equal(sniffMime(bytes([0x00, 0x01, 0x02]), "main.py"), null);
  assert.equal(sniffMime(bytes([0xc3, 0x28]), "slikts.txt"), null);
  assert.equal(sniffMime(new Uint8Array(), "tukss.txt"), null);
});

test("sniffMime neatzīst SVG kā attēlu", () => {
  assert.equal(sniffMime(bytes("<svg onload=alert(1)>"), "zimejums.svg"), null);
});

test("hasExif atrod EXIF JPEG, PNG un WebP failos", () => {
  const jpegExif = bytes([0xff, 0xd8, 0xff, 0xe1, 0x00, 0x10], "Exif", [0, 0], new Array(8).fill(0), [0xff, 0xda]);
  const jpegClean = bytes([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0, 0, 0xff, 0xda]);
  assert.equal(hasExif(jpegExif, "image/jpeg"), true);
  assert.equal(hasExif(jpegClean, "image/jpeg"), false);
  assert.equal(hasExif(bytes(PNG_SIG, pngChunk("IHDR", 13), pngChunk("eXIf", 4), pngChunk("IEND")), "image/png"), true);
  assert.equal(hasExif(bytes(PNG_SIG, pngChunk("IHDR", 13), pngChunk("IDAT", 2), pngChunk("IEND")), "image/png"), false);
  const webp = (chunk: string) => bytes("RIFF", [0, 0, 0, 0], "WEBP", chunk, [2, 0, 0, 0], [0, 0]);
  assert.equal(hasExif(webp("EXIF"), "image/webp"), true);
  assert.equal(hasExif(webp("VP8 "), "image/webp"), false);
  assert.equal(hasExif(bytes("GIF89a"), "image/gif"), false);
});

test("hasExif atsaka IPTC, komentārus, tIME un animāciju (atļauto bloku saraksts)", () => {
  const jpegIptc = bytes([0xff, 0xd8, 0xff, 0xed, 0x00, 0x04, 0, 0, 0xff, 0xda]);
  const jpegComment = bytes([0xff, 0xd8, 0xff, 0xfe, 0x00, 0x04, 0, 0, 0xff, 0xda]);
  const jpegIcc = bytes([0xff, 0xd8, 0xff, 0xe2, 0x00, 0x04, 0, 0, 0xff, 0xda]);
  assert.equal(hasExif(jpegIptc, "image/jpeg"), true);
  assert.equal(hasExif(jpegComment, "image/jpeg"), true);
  assert.equal(hasExif(jpegIcc, "image/jpeg"), false);
  assert.equal(hasExif(bytes(PNG_SIG, pngChunk("IHDR", 13), pngChunk("tIME", 7), pngChunk("IEND")), "image/png"), true);
  assert.equal(hasExif(bytes(PNG_SIG, pngChunk("IHDR", 13), pngChunk("acTL", 8), pngChunk("IEND")), "image/png"), true);
  assert.equal(hasExif(bytes(PNG_SIG, pngChunk("IHDR", 13), pngChunk("sRGB", 1), pngChunk("IDAT", 2), pngChunk("IEND")), "image/png"), false);
  const webp = (chunk: string) => bytes("RIFF", [0, 0, 0, 0], "WEBP", chunk, [2, 0, 0, 0], [0, 0]);
  assert.equal(hasExif(webp("ANIM"), "image/webp"), true);
  assert.equal(hasExif(webp("VP8L"), "image/webp"), false);
});

test("cleanFileName noņem ceļu un bīstamās zīmes", () => {
  assert.equal(cleanFileName("../../etc/passwd"), "passwd");
  assert.equal(cleanFileName("C:\\Users\\a\\darbs.py"), "darbs.py");
  assert.equal(cleanFileName('<script>"x".js'), "scriptx.js");
  assert.equal(cleanFileName("a\u0000b\nc.txt"), "abc.txt");
  assert.equal(cleanFileName(".."), "fails");
  const long = cleanFileName(`${"a".repeat(300)}.py`);
  assert.equal(long.length, 120);
  assert.ok(long.endsWith(".py"));
});

test("parseAttachmentPath pieņem tikai grupa/lietotājs/uuid.ext", () => {
  const club = "11111111-1111-4111-8111-111111111111";
  const user = "22222222-2222-4222-8222-222222222222";
  const file = "33333333-3333-4333-8333-333333333333";
  assert.deepEqual(parseAttachmentPath(`${club}/${user}/${file}.png`), { clubId: club, userId: user, ext: "png" });
  assert.equal(parseAttachmentPath(`${club}/${user}/../${file}.png`), null);
  assert.equal(parseAttachmentPath(`${club}/${user}/${file}.PNG`), null);
});

test("imageBox saglabā proporcijas un nepalielina", () => {
  assert.deepEqual(imageBox(4000, 3000), { width: 360, height: 270 });
  assert.deepEqual(imageBox(1000, 4000), { width: 80, height: 320 });
  assert.deepEqual(imageBox(100, 50), { width: 100, height: 50 });
});

test("cleanFileName noņem virziena zīmes, nameForMime liek paplašinājumu pēc satura", () => {
  assert.equal(cleanFileName("attels\u202Egnp.exe"), "attelsgnp.exe");
  assert.equal(nameForMime("setup.bat", "application/pdf"), "setup.pdf");
  assert.equal(nameForMime("bilde.jpeg", "image/jpeg"), "bilde.jpeg");
  assert.equal(nameForMime("index.html", "text/plain"), "index.html");
  assert.equal(nameForMime("projekts", "application/zip"), "projekts.zip");
});
