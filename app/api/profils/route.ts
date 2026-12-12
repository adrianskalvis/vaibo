import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/data/me";
import { getProfileCard } from "@/lib/data/profile-card";
import { USERNAME_MAX } from "@/lib/profile-card/types";
import { createRateLimiter } from "@/lib/rate-limit";

const params = z.object({
  u: z.string().trim().min(2).max(USERNAME_MAX),
  klubs: z.uuid().optional(),
  skats: z.enum(["karte", "logs"]).default("karte"),
});

// Logs izpilda ap 10 vaicājumu. 60 atvēršanas minūtē pietiek, klikšķinot pa vārdiem (drosibas-audits, 13.12.).
const allowCard = createRateLimiter(60, 60_000);

// Profila kartīte un vidējais logs (BACKLOG punkts 25). Tikai ienākušiem, tāpat kā lapa /u/[segvārds].
// Visi vaicājumi iet ar lietotāja sesiju, tāpēc RLS nosaka, ko drīkst redzēt (draugi, grupas biedri).
export async function GET(request: NextRequest) {
  const { user } = await getSession();
  if (!user) return NextResponse.json({ ok: false, error: "Profilus redz ienākuši lietotāji." }, { status: 401 });
  if (!allowCard(user.id)) return NextResponse.json({ ok: false, error: "Pārāk daudz profilu minūtē. Pagaidi mirkli." }, { status: 429 });

  const parsed = params.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Šo profilu nevar atvērt. Pārlādē lapu." }, { status: 400 });

  const { u, klubs, skats } = parsed.data;
  const data = await getProfileCard(u, {
    clubId: klubs ?? null,
    detail: skats === "logs",
  });
  if (!data) return NextResponse.json({ ok: false, error: "Tāda lietotāja nav." }, { status: 404 });
  return NextResponse.json({ ok: true, data }, { headers: { "Cache-Control": "private, no-store" } });
}
