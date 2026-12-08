"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSession } from "@/lib/data/me";
import type { ActionResult } from "@/lib/types";

const userId = z.uuid();

type FriendRpc = "rpc_friend_request" | "rpc_friend_respond" | "rpc_friend_remove" | "rpc_block_user" | "rpc_unblock_user";

// v19 funkcijas met latvisku tekstu: P0001 ātruma limitam, P0002 "nav atrasts" (arī bloķēšanai, lai to neatklātu).
// Citas kļūdas (tīkls, tiesības) paliek servera žurnālā.
const SHOWN_CODES = new Set(["P0001", "P0002"]);

function friendly(error: { code?: string; message: string }): string {
  if (error.code && SHOWN_CODES.has(error.code) && error.message) return `${error.message.replace(/\.$/, "")}.`;
  return "Neizdevās. Pamēģini vēlreiz.";
}

async function callFriendRpc<T>(name: FriendRpc, args: Record<string, unknown>): Promise<ActionResult<T>> {
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { data, error } = await sb.rpc(name, args);
  if (error) {
    console.error(name, error.code, error.message);
    return { ok: false, error: friendly(error) };
  }
  revalidatePath("/draugi");
  revalidatePath("/u/[username]", "page");
  return { ok: true, data: data as T };
}

function badUser<T>(): ActionResult<T> {
  return { ok: false, error: "Šāda lietotāja nav. Pārlādē lapu." };
}

// Atbilde 'pending' vai 'accepted' (ja otrs jau bija sūtījis pieprasījumu tev).
export async function sendFriendRequest(id: string): Promise<ActionResult<"pending" | "accepted">> {
  if (!userId.safeParse(id).success) return badUser();
  return callFriendRpc("rpc_friend_request", { p_user: id });
}

export async function respondFriendRequest(id: string, accept: boolean): Promise<ActionResult> {
  if (!userId.safeParse(id).success || typeof accept !== "boolean") return badUser();
  return callFriendRpc("rpc_friend_respond", { p_user: id, p_accept: accept });
}

// Noņem draugu vai atsauc paša sūtītu pieprasījumu.
export async function removeFriend(id: string): Promise<ActionResult> {
  if (!userId.safeParse(id).success) return badUser();
  return callFriendRpc("rpc_friend_remove", { p_user: id });
}

export async function blockUser(id: string): Promise<ActionResult> {
  if (!userId.safeParse(id).success) return badUser();
  return callFriendRpc("rpc_block_user", { p_user: id });
}

export async function unblockUser(id: string): Promise<ActionResult> {
  if (!userId.safeParse(id).success) return badUser();
  return callFriendRpc("rpc_unblock_user", { p_user: id });
}
