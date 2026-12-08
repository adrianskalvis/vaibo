"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { safeText } from "@/lib/text-input";
import { getSession } from "@/lib/data/me";
import { notifyDiscord } from "@/lib/discord";
import type { ActionResult } from "@/lib/types";

const eventId = z.uuid();

function friendly(message: string) {
  if (message.includes("jau esi pieteicies")) return "Tu jau esi pieteicies.";
  if (message.includes("vēl nav atvērta")) return "Pieteikšanās vēl nav atvērta.";
  if (message.includes("jau ir sācies")) return "Pasākums jau ir sācies.";
  return "Neizdevās. Pamēģini vēlreiz.";
}

// Vieta pasākumā: vienā transakcijā ar rindas bloķēšanu (rpc_register).
export async function registerForEvent(id: string): Promise<ActionResult<{ status: "confirmed" | "waitlist" }>> {
  if (!eventId.safeParse(id).success) return { ok: false, error: "Nepareizs pasākums." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc("rpc_register", { p_event: id });
  if (error) {
    console.error("registerForEvent", error.message);
    return { ok: false, error: friendly(error.message) };
  }
  revalidatePath("/", "layout");
  return { ok: true, data: { status: data as "confirmed" | "waitlist" } };
}

export async function cancelRegistration(id: string): Promise<ActionResult> {
  if (!eventId.safeParse(id).success) return { ok: false, error: "Nepareizs pasākums." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_cancel", { p_event: id });
  if (error) {
    console.error("cancelRegistration", error.message);
    return { ok: false, error: "Neizdevās atteikties." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

const createSchema = z
  .object({
    clubId: z.uuid(),
    clubSlug: z.string().regex(/^[a-z0-9-]{2,40}$/),
    title: safeText({ min: 3, max: 100, minMessage: "Nosaukumam vajag vismaz 3 zīmes." }),
    description: safeText({ max: 1000, multiline: true }).optional(),
    location: safeText({ min: 2, max: 100, minMessage: "Kur notiks?" }),
    startsAt: z.coerce.date().refine((d) => d.getTime() > Date.now(), "Datumam jābūt nākotnē."),
    seats: z.coerce.number().int().min(1, "Vismaz 1 vieta.").max(500, "Līdz 500 vietām."),
  });

// Pasākumu veido grupas kapteinis (RLS manage_events).
export async function createEvent(_: unknown, form: FormData): Promise<ActionResult<{ id: string }>> {
  const parsed = createSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Pārbaudi laukus." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const d = parsed.data;
  const { data, error } = await sb
    .from("events")
    .insert({
      club_id: d.clubId,
      title: d.title,
      description: d.description || null,
      location: d.location,
      starts_at: d.startsAt.toISOString(),
      seats: d.seats,
      created_by: user.id,
    })
    .select("id")
    .single();
  if (error) {
    console.error("createEvent", error.message);
    return { ok: false, error: error.code === "42501" ? "Pasākumus veido tikai kapteiņi." : "Pasākums netika saglabāts." };
  }
  await notifyDiscord("pasākums", d.title, `/g/${d.clubSlug}/pasakumi/${data.id}`);
  revalidatePath(`/g/${d.clubSlug}/pasakumi`);
  return { ok: true, data: { id: data.id } };
}
