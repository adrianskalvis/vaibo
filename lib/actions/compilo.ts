"use server";

import { z } from "zod";
import { getSession } from "@/lib/data/me";
import { safeText } from "@/lib/text-input";
import { MAX_CODE_CHARS, MAX_STDIN_CHARS } from "@/lib/compilo/languages";
import type { ActionResult } from "@/lib/types";

// Vaibo Compilo koda gabali (BACKLOG 31). Tiesības un limitus (200 lietotājam) pārbauda datubāze (migrācija v31).

const P0001 = "P0001";
const LANGUAGE_IDS = ["html", "javascript", "python", "php", "c", "cpp", "sql"] as const;

const saveSchema = z.object({
  id: z.uuid().nullable(),
  language: z.enum(LANGUAGE_IDS),
  title: safeText({ min: 1, max: 80, minMessage: "Uzraksti nosaukumu.", maxMessage: "Nosaukums ir par garu. Līdz 80 zīmēm." }),
  code: z.string().max(MAX_CODE_CHARS, "Kods ir par garu. Līdz 100 000 zīmēm."),
  stdin: z.string().max(MAX_STDIN_CHARS, "Ievade ir par garu. Līdz 10 000 zīmēm."),
});

export type SavedSnippet = { id: string; title: string; language: string; isShared: boolean; updatedAt: string };

export async function saveSnippet(input: z.input<typeof saveSchema>): Promise<ActionResult<{ id: string }>> {
  const parsed = saveSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Ienāc, lai saglabātu kodu." };
  const { id, ...fields } = parsed.data;
  const query = id
    ? sb.from("compilo_snippets").update(fields).eq("id", id).eq("user_id", user.id).select("id")
    : sb.from("compilo_snippets").insert({ ...fields, user_id: user.id }).select("id");
  const { data, error } = await query;
  if (error) {
    console.error("saveSnippet", error.code, error.message);
    return { ok: false, error: error.code === P0001 ? error.message : "Neizdevās saglabāt. Pamēģini vēlreiz." };
  }
  const row = data?.[0];
  if (!row) return { ok: false, error: "Šo kodu saglabāt var tikai tā autors." };
  return { ok: true, data: { id: row.id as string } };
}

const shareSchema = z.object({ id: z.uuid(), shared: z.boolean() });

export async function setSnippetShared(input: z.input<typeof shareSchema>): Promise<ActionResult> {
  const parsed = shareSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Ienāc, lai dalītos ar kodu." };
  const { data, error } = await sb
    .from("compilo_snippets")
    .update({ is_shared: parsed.data.shared })
    .eq("id", parsed.data.id)
    .eq("user_id", user.id)
    .select("id");
  if (error) {
    console.error("setSnippetShared", error.code, error.message);
    return { ok: false, error: "Neizdevās dalīties. Pamēģini vēlreiz." };
  }
  if (!data?.length) return { ok: false, error: "Dalīties var tikai ar savu kodu." };
  return { ok: true };
}

export async function deleteSnippet(id: string): Promise<ActionResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Nepareizi dati." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Ienāc, lai izdzēstu kodu." };
  const { error } = await sb.from("compilo_snippets").delete().eq("id", id).eq("user_id", user.id);
  if (error) {
    console.error("deleteSnippet", error.code, error.message);
    return { ok: false, error: "Neizdevās izdzēst. Pamēģini vēlreiz." };
  }
  return { ok: true };
}
