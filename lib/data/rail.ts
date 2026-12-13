import "server-only";
import { cache } from "react";
import { getSession } from "@/lib/data/me";
import type { RailLayout } from "@/lib/rail/layout";
import { parseLayout } from "@/lib/rail/schema";

// Saglabātā grupu joslas kārtība (migrācija v17). Nav rindas vai bojāta forma: null, josla rāda datubāzes secību.
export const getRailLayout = cache(async (): Promise<RailLayout | null> => {
  const { sb, user } = await getSession();
  if (!user) return null;
  const { data, error } = await sb.from("rail_layouts").select("layout").eq("user_id", user.id).maybeSingle();
  if (error) {
    console.error("getRailLayout", error.message);
    return null;
  }
  return data ? parseLayout(data.layout) : null;
});
