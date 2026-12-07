import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/data/me";
import { serverEnv } from "@/lib/env";

const query = z.string().trim().min(2).max(150);

// Stack Exchange API starpnieks. Tikai ienākušiem lietotājiem.
export async function GET(request: NextRequest) {
  const { user } = await getSession();
  if (!user) return NextResponse.json({ ok: false, error: "Vispirms ienāc." }, { status: 401 });

  const parsed = query.safeParse(request.nextUrl.searchParams.get("q"));
  if (!parsed.success) return NextResponse.json({ ok: false, error: "Jautājums par īsu." }, { status: 400 });

  const url = new URL("https://api.stackexchange.com/2.3/search/advanced");
  url.search = new URLSearchParams({
    order: "desc",
    sort: "relevance",
    q: parsed.data,
    site: "stackoverflow",
    pagesize: "8",
    filter: "default",
    ...(serverEnv.stackExchangeKey ? { key: serverEnv.stackExchangeKey } : {}),
  }).toString();

  try {
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as {
      items?: Array<{ title: string; link: string; score: number; answer_count: number; is_answered: boolean; tags: string[] }>;
    };
    // Virsraksti nāk ar HTML entītijām. React tos izvada kā tekstu, tāpēc atkodēšana ir droša.
    const decode = (s: string) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    const data = (json.items ?? [])
      .filter((i) => i.link.startsWith("https://stackoverflow.com/"))
      .map((i) => ({ ...i, title: decode(i.title) }));
    return NextResponse.json({ ok: true, data });
  } catch (err) {
    console.error("so search", err);
    return NextResponse.json({ ok: false, error: "Stack Overflow neatbild. Pamēģini vēlāk." }, { status: 502 });
  }
}
