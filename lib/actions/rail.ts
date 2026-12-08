"use server";

import { getSession } from "@/lib/data/me";
import { parseLayout } from "@/lib/rail/layout";
import type { ActionResult } from "@/lib/types";

// Saglabā grupu joslas secību. Formu pārbauda šeit un vēlreiz `rpc_save_rail_layout` datubāzē.
export async function saveRailLayout(input: unknown): Promise<ActionResult> {
  const layout = parseLayout(input);
  if (!layout) return { ok: false, error: "Secība nesaglabājās. Pārlādē lapu un kārto vēlreiz." };
  const { sb, user } = await getSession();
  if (!user) return { ok: false, error: "Vispirms ienāc." };
  const { error } = await sb.rpc("rpc_save_rail_layout", { p_layout: layout });
  if (error) {
    console.error("saveRailLayout", error.message);
    return { ok: false, error: "Secība nesaglabājās. Pamēģini vēlreiz." };
  }
  return { ok: true };
}
