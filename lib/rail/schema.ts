import { z } from "zod";
import { safeText } from "@/lib/text-input";
import { CLUB_COLORS } from "@/lib/types";
import { FOLDER_CLUBS_MIN, FOLDER_ID_PATTERN, FOLDER_NAME_MAX, type RailLayout } from "@/lib/rail/layout";

// Grupu joslas kārtības pārbaude serverī. Forma sakrīt ar datubāzes pārbaudi `vaibo_rail_layout_ok` (migrācija v17).
// Datubāze pieņem tikai mazos burtus, tāpēc šeit tas pats, ne z.uuid().
const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
const LAYOUT_MAX_BYTES = 16384;

const layoutSchema = z.object({
  v: z.literal(1),
  items: z
    .array(
      z.discriminatedUnion("t", [
        z.object({ t: z.literal("club"), id: uuid }).strict(),
        z
          .object({
            t: z.literal("folder"),
            id: z.string().regex(FOLDER_ID_PATTERN),
            name: safeText({ min: 1, max: FOLDER_NAME_MAX }),
            color: z.enum(CLUB_COLORS),
            open: z.boolean(),
            clubs: z.array(uuid).min(FOLDER_CLUBS_MIN).max(100),
          })
          .strict(),
      ]),
    )
    .max(200),
}).strict().superRefine((layout, ctx) => {
  // Tie paši noteikumi kā `vaibo_rail_layout_ok`: grupa un mape tikai vienu reizi, līdz 16 KB.
  const ids = layout.items.flatMap((i) => (i.t === "club" ? [i.id] : [i.id, ...i.clubs]));
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: "custom", message: "duplicate" });
  if (new TextEncoder().encode(JSON.stringify(layout)).length > LAYOUT_MAX_BYTES) ctx.addIssue({ code: "custom", message: "too large" });
});

export function parseLayout(raw: unknown): RailLayout | null {
  const parsed = layoutSchema.safeParse(raw);
  return parsed.success ? (parsed.data as RailLayout) : null;
}

