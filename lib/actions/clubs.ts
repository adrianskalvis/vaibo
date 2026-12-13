"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { safeText } from "@/lib/text-input";
import { getSession } from "@/lib/data/me";
import { addGuildRole } from "@/lib/discord";
import { CLUB_COLORS, type ActionResult } from "@/lib/types";
import { userDbMessage } from "@/lib/actions/db-message";

const uuid = z.uuid();

function dbError(scope: string, message: string, fallback = "Neizdevās. Pamēģini vēlreiz.") {
  console.error(scope, message);
  // Datubāzes kļūdas ar latvisku tekstu rādām lietotājam, pārējās ne.
  return userDbMessage(message, 120, fallback);
}

// Publiska grupa: uzreiz biedrs. Privāta: pieteikums administratoram.
export async function joinClub(clubId: string): Promise<ActionResult<{ status: string }>> {
  if (!uuid.safeParse(clubId).success) return { ok: false, error: "Nepareiza grupa." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc("rpc_join_club", { p_club: clubId });
  if (error) return { ok: false, error: dbError("joinClub", error.message) };
  if (data === "member") await addGuildRole(user.id, clubId);
  revalidatePath("/", "layout");
  return { ok: true, data: { status: String(data) } };
}

export async function leaveClub(clubId: string): Promise<ActionResult> {
  if (!uuid.safeParse(clubId).success) return { ok: false, error: "Nepareiza grupa." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_leave_club", { p_club: clubId });
  if (error) return { ok: false, error: dbError("leaveClub", error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function joinByInvite(code: string): Promise<ActionResult<{ slug: string }>> {
  const parsed = z.string().trim().min(6).max(40).regex(/^[a-zA-Z0-9]+$/).safeParse(code);
  if (!parsed.success) return { ok: false, error: "Ielūguma kods nav derīgs." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data: clubId, error } = await sb.rpc("rpc_join_by_invite", { p_code: parsed.data.toLowerCase() });
  if (error || !clubId) return { ok: false, error: dbError("joinByInvite", error?.message ?? "", "Ielūguma kods nav derīgs.") };
  await addGuildRole(user.id, String(clubId));
  const { data: club } = await sb.from("clubs").select("slug").eq("id", clubId).single();
  revalidatePath("/", "layout");
  return { ok: true, data: { slug: club?.slug ?? "" } };
}

export async function handleJoinRequest(clubId: string, userId: string, approve: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(clubId).success || !uuid.safeParse(userId).success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_handle_join_request", { p_club: clubId, p_user: userId, p_approve: approve });
  if (error) return { ok: false, error: dbError("handleJoinRequest", error.message) };
  if (approve) await addGuildRole(userId, clubId);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function setClubAdmin(clubId: string, userId: string, admin: boolean): Promise<ActionResult> {
  if (!uuid.safeParse(clubId).success || !uuid.safeParse(userId).success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_set_club_admin", { p_club: clubId, p_user: userId, p_admin: admin });
  if (error) return { ok: false, error: dbError("setClubAdmin", error.message) };
  revalidatePath("/", "layout");
  return { ok: true };
}

const createSchema = z.object({
  name: safeText({ min: 3, max: 40, minMessage: "Nosaukumam vajag vismaz 3 burtus." }),
  description: safeText({ max: 200 }).optional(),
  color: z.enum(CLUB_COLORS),
  visibility: z.enum(["public", "private"]),
  kind: z.enum(["group", "class"]).default("group"),
});

function slugify(name: string) {
  const map: Record<string, string> = { ā: "a", č: "c", ē: "e", ģ: "g", ī: "i", ķ: "k", ļ: "l", ņ: "n", š: "s", ū: "u", ž: "z" };
  const base = name
    .toLowerCase()
    .replace(/[āčēģīķļņšūž]/g, (ch) => map[ch] ?? ch)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return base.length >= 2 ? base : `grupa-${Math.random().toString(36).slice(2, 6)}`;
}

// Jauna grupa: izveido ar lietotāja tiesībām (RLS), autoru ieliek kā kapteini ar servera atslēgu.
export async function createClub(_: unknown, form: FormData): Promise<ActionResult> {
  const parsed = createSchema.safeParse({
    name: form.get("name"),
    description: form.get("description") || undefined,
    color: form.get("color"),
    visibility: form.get("visibility"),
    kind: form.get("kind") || undefined,
  });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };

  let slug = slugify(parsed.data.name);
  const { data: taken } = await sb.from("public_clubs").select("id").eq("slug", slug).maybeSingle();
  if (taken) slug = `${slug.slice(0, 34)}-${Math.random().toString(36).slice(2, 6)}`;

  // Bez .select() pie insert: RETURNING pārbauda read_clubs ar can_read_club(id), un tā vēl neredz
  // tikko ievietoto grupu tajā pašā vaicājumā. Tad PostgREST atbildēja ar RLS kļūdu (atrasts 08.12., cikls 3).
  // Klase vienmēr ir privāta: skolēni ir nepilngadīgi, un iesniegumi nav publiski (migrācija v22).
  const visibility = parsed.data.kind === "class" ? "private" : parsed.data.visibility;
  const { error } = await sb.from("clubs").insert({ ...parsed.data, visibility, slug, created_by: user.id });
  if (error) return { ok: false, error: dbError("createClub", error.message) };
  const { data: club } = await sb.from("clubs").select("id, slug").eq("slug", slug).single();
  if (!club) return { ok: false, error: dbError("createClub", "grupa izveidota, bet nav nolasāma") };

  // Autoru par kapteini padara datubāzes trigeris uz clubs.
  revalidatePath("/", "layout");
  redirect(`/g/${club.slug}/${parsed.data.kind === "class" ? "uzdevumi" : "cats"}`);
}
