"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getMe, getSession } from "@/lib/data/me";
import { setClubAdmin } from "@/lib/actions/clubs";
import type { ActionResult } from "@/lib/types";

async function requireAdmin() {
  const me = await getMe();
  return me?.profile.is_global_admin ? me : null;
}

const reportSchema = z.object({ id: z.uuid(), status: z.enum(["resolved", "dismissed"]) });

export async function handleReport(input: z.input<typeof reportSchema>): Promise<ActionResult> {
  const parsed = reportSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizs ziņojums." };
  const me = await requireAdmin();
  if (!me) return { ok: false, error: "Tikai administratoram." };
  const { sb } = await getSession();
  const { error } = await sb.from("reports").update({ status: parsed.data.status, handled_by: me.id }).eq("id", parsed.data.id);
  if (error) {
    console.error("handleReport", error.message);
    return { ok: false, error: "Neizdevās." };
  }
  revalidatePath("/admin");
  return { ok: true };
}

const moderateSchema = z.object({ id: z.uuid(), action: z.enum(["remove", "dismiss"]) });

// "Dzēst ziņu/tēmu/atbildi" /admin: rpc_moderate_report (v18) mīksti dzēš ziņu, tēmu vai atbildi un aizver visus ziņojumus par to.
export async function moderateReport(input: z.input<typeof moderateSchema>): Promise<ActionResult> {
  const parsed = moderateSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Nepareizs ziņojums." };
  if (!(await requireAdmin())) return { ok: false, error: "Tikai administratoram." };
  const { sb } = await getSession();
  const { error } = await sb.rpc("rpc_moderate_report", { p_report: parsed.data.id, p_action: parsed.data.action });
  if (error) {
    console.error("moderateReport", error.code, error.message);
    return { ok: false, error: error.code === "P0001" ? error.message : "Neizdevās." };
  }
  revalidatePath("/admin");
  return { ok: true };
}

const captainSchema = z.object({ clubId: z.uuid(), username: z.string().trim().min(2).max(32) });

// Kapteiņa pievienošana pēc segvārda. Limitu 5 un galvenās grupas noteikumu pārbauda rpc_set_club_admin.
export async function addCaptain(input: z.input<typeof captainSchema>): Promise<ActionResult> {
  const parsed = captainSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Ieraksti segvārdu." };
  if (!(await requireAdmin())) return { ok: false, error: "Tikai administratoram." };
  const { sb } = await getSession();
  const { data: profile } = await sb.from("profiles").select("id").eq("username", parsed.data.username).maybeSingle();
  if (!profile) return { ok: false, error: "Tāda lietotāja nav." };
  const res = await setClubAdmin(parsed.data.clubId, profile.id, true);
  revalidatePath("/admin");
  return res;
}

export async function removeCaptain(clubId: string, userId: string): Promise<ActionResult> {
  if (!(await requireAdmin())) return { ok: false, error: "Tikai administratoram." };
  const res = await setClubAdmin(clubId, userId, false);
  revalidatePath("/admin");
  return res;
}

export async function deleteDemoData(): Promise<ActionResult<{ summary: string }>> {
  if (!(await requireAdmin())) return { ok: false, error: "Tikai administratoram." };
  const { sb } = await getSession();
  const { data, error } = await sb.rpc("rpc_delete_demo");
  if (error) {
    console.error("deleteDemoData", error.message);
    return { ok: false, error: "Neizdevās." };
  }
  revalidatePath("/", "layout");
  return { ok: true, data: { summary: JSON.stringify(data) } };
}
