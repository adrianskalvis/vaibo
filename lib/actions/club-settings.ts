"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { safeText } from "@/lib/text-input";
import { getSession } from "@/lib/data/me";
import { CLUB_COLORS, type ActionResult } from "@/lib/types";
import { userDbMessage } from "@/lib/actions/db-message";

// Grupas administratora darbības (BACKLOG punkts 30). Tiesības pārbauda datubāze: edit_club politika un v9 kolonnu tiesības,
// rpc_remove_club_member un rpc_rename_club_tag (migrācija v30). Šeit tikai ievaddatu pārbaude un saprotama kļūda.

function dbError(scope: string, message: string, fallback = "Neizdevās. Pamēģini vēlreiz.") {
  console.error(scope, message);
  return userDbMessage(message, 120, fallback);
}

const clubSchema = z.object({
  clubId: z.uuid(),
  name: safeText({ min: 3, max: 40, minMessage: "Nosaukumam vajag vismaz 3 burtus.", maxMessage: "Nosaukums līdz 40 zīmēm." }),
  description: safeText({ max: 200, maxMessage: "Apraksts līdz 200 zīmēm." }),
  color: z.enum(CLUB_COLORS),
  visibility: z.enum(["public", "private"]),
});

export async function updateClub(input: z.input<typeof clubSchema>): Promise<ActionResult> {
  const parsed = clubSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { clubId, description, ...rest } = parsed.data;
  // RLS atteikums update gadījumā ir 0 rindas bez kļūdas, tāpēc rindu skaitu pārbaudām ar count.
  const { error, count } = await sb
    .from("clubs")
    .update({ ...rest, description: description || null }, { count: "exact" })
    .eq("id", clubId);
  if (error) return { ok: false, error: dbError("updateClub", error.message) };
  if (!count) return { ok: false, error: "Grupu maina tikai tās kapteiņi." };
  revalidatePath("/", "layout");
  return { ok: true };
}

const memberSchema = z.object({ clubId: z.uuid(), userId: z.uuid(), ban: z.boolean().default(false) });

export async function removeMember(input: z.input<typeof memberSchema>): Promise<ActionResult> {
  const parsed = memberSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { clubId, userId, ban } = parsed.data;
  // p_ban ieraksta club_bans, un izņemtais vairs nevar ienākt ne pats, ne ar kodu, ne ar pieteikumu (v32).
  const { error } = await sb.rpc("rpc_remove_club_member", { p_club: clubId, p_user: userId, p_ban: ban });
  if (error) return { ok: false, error: dbError("removeMember", error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

const unbanSchema = z.object({ clubId: z.uuid(), userId: z.uuid() });

// Atļauj izņemtam biedram ienākt atkal (rpc_club_unban, v32).
export async function unbanMember(input: z.input<typeof unbanSchema>): Promise<ActionResult> {
  const parsed = unbanSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_club_unban", { p_club: parsed.data.clubId, p_user: parsed.data.userId });
  if (error) return { ok: false, error: dbError("unbanMember", error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

// Aizliegums cilvēkam, kas nav biedrs, piemēram, pēc pieteikuma (rpc_club_ban, v34). Pieteikumu datubāze izdzēš.
export async function banApplicant(input: z.input<typeof unbanSchema>): Promise<ActionResult> {
  const parsed = unbanSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_club_ban", { p_club: parsed.data.clubId, p_user: parsed.data.userId });
  if (error) return { ok: false, error: dbError("banApplicant", error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

// Jauns ielūguma kods. Vecais pārstāj derēt (rpc_rotate_club_invite, migrācija v30).
export async function rotateInvite(clubId: string): Promise<ActionResult<{ code: string }>> {
  if (!z.uuid().safeParse(clubId).success) return { ok: false, error: "Nepareiza grupa." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc("rpc_rotate_club_invite", { p_club: clubId });
  if (error || typeof data !== "string") return { ok: false, error: dbError("rotateInvite", error?.message ?? "") };
  return { ok: true, data: { code: data } };
}

const renameSchema = z.object({
  tagId: z.uuid(),
  name: safeText({ min: 1, max: 30, minMessage: "Ieraksti nosaukumu.", maxMessage: "Nosaukums līdz 30 zīmēm." }),
});

export async function renameClubTag(input: z.input<typeof renameSchema>): Promise<ActionResult> {
  const parsed = renameSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi nosaukumu." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_rename_club_tag", { p_tag: parsed.data.tagId, p_name: parsed.data.name });
  if (error) {
    if (error.code === "23505") return { ok: false, error: "Tāds nosaukums jau ir. Izvēlies citu." };
    return { ok: false, error: dbError("renameClubTag", error.message, "Birka netika pārdēvēta. Pamēģini vēlreiz.") };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
