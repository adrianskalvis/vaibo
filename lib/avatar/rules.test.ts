import { test } from "node:test";
import assert from "node:assert/strict";
import { avatarPublicUrl, avatarSizeOk, centerCrop, clampCrop, imageSize, isStickerAvatar, ownAvatarPath, sourceRect, zoomCrop } from "./rules";

const SB = "https://abc.supabase.co";
const ME = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const FILE = "33333333-3333-4333-8333-333333333333";

test("ownAvatarPath atdod tikai šī lietotāja augšupielādi", () => {
  assert.equal(ownAvatarPath(SB, avatarPublicUrl(SB, `${ME}/${FILE}.webp`), ME), `${ME}/${FILE}.webp`);
  assert.equal(ownAvatarPath(SB, avatarPublicUrl(SB, `${OTHER}/${FILE}.webp`), ME), null);
  assert.equal(ownAvatarPath(SB, "https://cdn.discordapp.com/avatars/1/a.png", ME), null);
  assert.equal(ownAvatarPath(SB, "/stickers/zibens.svg", ME), null);
  assert.equal(ownAvatarPath(SB, avatarPublicUrl(SB, `${ME}/../${OTHER}/${FILE}.webp`), ME), null);
  assert.equal(ownAvatarPath(SB, null, ME), null);
});

test("isStickerAvatar pieņem tikai /stickers/<slug>.svg", () => {
  assert.equal(isStickerAvatar("/stickers/zibens.svg"), true);
  assert.equal(isStickerAvatar("/stickers/../x.svg"), false);
  assert.equal(isStickerAvatar("/stickers/a.svg?x"), false);
  assert.equal(isStickerAvatar("https://cdn.discordapp.com/x.png"), false);
  assert.equal(isStickerAvatar(null), false);
});

test("centerCrop pārklāj logu un sourceRect ir kvadrāts attēla vidū", () => {
  const c = centerCrop(800, 400, 200);
  assert.deepEqual(c, { zoom: 1, x: -100, y: 0 });
  assert.deepEqual(sourceRect(c, 800, 400, 200), { sx: 200, sy: 0, size: 400 });
});

test("clampCrop neļauj atstāt tukšu malu", () => {
  const c = clampCrop({ zoom: 1, x: 50, y: -999 }, 800, 400, 200);
  assert.deepEqual(c, { zoom: 1, x: 0, y: 0 });
  assert.equal(clampCrop({ zoom: 9, x: 0, y: 0 }, 400, 400, 200).zoom, 4);
  assert.equal(clampCrop({ zoom: 0.2, x: 0, y: 0 }, 400, 400, 200).zoom, 1);
});

test("zoomCrop tur loga centru uz tā paša punkta", () => {
  const c = zoomCrop(centerCrop(400, 400, 200), 2, 400, 400, 200);
  assert.deepEqual(c, { zoom: 2, x: -100, y: -100 });
  assert.deepEqual(sourceRect(c, 400, 400, 200), { sx: 100, sy: 100, size: 200 });
});

test("imageSize nolasa PNG, JPEG un WebP galveni", () => {
  const png = new Uint8Array(24);
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 2, 0, 0, 0, 1, 0]);
  assert.deepEqual(imageSize(png, "image/png"), { width: 512, height: 256 });

  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0, 0xff, 0xc0, 0, 11, 8, 0x01, 0x00, 0x02, 0x00, 3, 0, 0, 0]);
  assert.deepEqual(imageSize(jpeg, "image/jpeg"), { width: 512, height: 256 });

  const vp8x = new Uint8Array(30);
  vp8x.set([...Buffer.from("RIFF"), 0, 0, 0, 0, ...Buffer.from("WEBPVP8X"), 10, 0, 0, 0, 0, 0, 0, 0, 0xff, 0x01, 0x00, 0xff, 0x01, 0x00]);
  assert.deepEqual(imageSize(vp8x, "image/webp"), { width: 512, height: 512 });

  assert.equal(imageSize(new Uint8Array(10), "image/png"), null);
});

test("avatarSizeOk pieņem tikai kvadrātu no 64 līdz 1024", () => {
  assert.equal(avatarSizeOk({ width: 512, height: 512 }), true);
  assert.equal(avatarSizeOk({ width: 512, height: 511 }), false);
  assert.equal(avatarSizeOk({ width: 20000, height: 20000 }), false);
  assert.equal(avatarSizeOk({ width: 16, height: 16 }), false);
  assert.equal(avatarSizeOk(null), false);
});
