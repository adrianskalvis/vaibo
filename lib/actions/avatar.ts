"use server";

import { z } from "zod";
import { getSession } from "@/lib/data/me";
import { currentAvatar, removeOldUpload, writeAvatar } from "@/lib/avatar/server";
import { createRateLimiter } from "@/lib/rate-limit";
import type { ActionResult } from "@/lib/types";

// Katra maiņa raksta datubāzē un var dzēst failu Storage. 20 maiņas 10 minūtēs pietiek izvēlei.
const allowChange = createRateLimiter(20, 10 * 60_000);
const TOO_FAST = "Pārāk daudz maiņu. Pagaidi 10 minūtes.";

// Uzlīme kā avatārs, bez augšupielādes. Īpašumtiesības pārbauda datubāze (rpc_set_sticker_avatar, v15).
export async function setStickerAvatar(stickerId: string): Promise<ActionResult<{ url: string }>> {
  if (!z.uuid().safeParse(stickerId).success) return { ok: false, error: "Šādas uzlīmes nav. Izvēlies citu." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  if (!allowChange(user.id)) return { ok: false, error: TOO_FAST };
  const oldUrl = await currentAvatar(user.id).catch(() => null);
  const { data, error } = await sb.rpc("rpc_set_sticker_avatar", { p_sticker: stickerId });
  if (error || typeof data !== "string") {
    if (error?.code === "42501") return { ok: false, error: "Šī uzlīme tev vēl nav." };
    console.error("setStickerAvatar", error?.message);
    return { ok: false, error: "Uzlīmi neizdevās uzlikt. Pamēģini vēlreiz." };
  }
  await removeOldUpload(user.id, oldUrl);
  return { ok: true, data: { url: data } };
}

// Bez bildes: rāda segvārda pirmo burtu.
export async function removeAvatar(): Promise<ActionResult> {
  const { user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  if (!allowChange(user.id)) return { ok: false, error: TOO_FAST };
  try {
    await writeAvatar(user.id, null);
    return { ok: true };
  } catch (err) {
    console.error("removeAvatar", err instanceof Error ? err.message : "nezināma kļūda");
    return { ok: false, error: "Bildi neizdevās noņemt. Pamēģini vēlreiz." };
  }
}
