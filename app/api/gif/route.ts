import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/data/me";
import { flags } from "@/lib/env";
import { isGifCategory } from "@/lib/gif";
import { allowGifSearch, searchGifs } from "@/lib/giphy";

const params = z.object({
  q: z.string().trim().max(50).optional(),
  kategorija: z.string().optional(),
  offset: z.coerce.number().int().min(0).max(240).default(0),
});

// GIPHY starpnieks GIF izvēlnei. Tikai ienākušiem: viesis čatā nevar rakstīt, un atslēgai ir limits.
export async function GET(request: NextRequest) {
  const { user } = await getSession();
  if (!user) return NextResponse.json({ ok: false, error: "Vispirms ienāc." }, { status: 401 });
  if (!flags.giphy) return NextResponse.json({ ok: false, error: "GIF vēl nav pieslēgti.", disabled: true }, { status: 503 });

  const parsed = params.safeParse(Object.fromEntries(request.nextUrl.searchParams));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Nepareizs pieprasījums." }, { status: 400 });
  if (!allowGifSearch(user.id)) return NextResponse.json({ ok: false, error: "Pārāk ātri. Pagaidi minūti." }, { status: 429 });

  const { q, kategorija, offset } = parsed.data;
  const search = q ? { query: q } : { category: isGifCategory(kategorija) ? kategorija : ("populari" as const) };
  try {
    const data = await searchGifs(search, offset);
    return NextResponse.json({ ok: true, data }, { headers: { "Cache-Control": "private, max-age=300" } });
  } catch (err) {
    console.error("gif search", err instanceof Error ? err.message : "nezināma kļūda");
    return NextResponse.json({ ok: false, error: "GIPHY neatbild. Pamēģini vēlāk." }, { status: 502 });
  }
}
