import type { Metadata } from "next";
import { Sparkle } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { PlusPreview } from "@/components/plus/PlusPreview";
import { PlusCheckout } from "@/components/plus/PlusCheckout";
import { GiftLink } from "@/components/plus/GiftLink";
import { ButtonLink } from "@/components/ui/Button";
import { getMe, getSession } from "@/lib/data/me";
import { getCover } from "@/lib/data/profile";
import { getAllStickers } from "@/lib/data/chat";
import { flags, serverEnv } from "@/lib/env";
import { GIFT_CENTS, GIFT_MONTHS, PLUS_MONTH_CENTS, euro } from "@/lib/stripe";
import { formatLongDate } from "@/lib/format";

export const metadata: Metadata = { title: "Vaibo+" };

// Tikai tas, kas kodā tiešām strādā (is_plus pārbaudes datubāzē un saskarnē).
const PERKS = [
  "Holo un Vaibo+ uzlīmes uz vāka",
  "Tavs vārds čatā izceltā krāsā",
  "Vēl 2 vāka krāsas: ogle un plūme",
  "Divreiz vairāk biļešu izlozēs",
  "Pieteikšanās pasākumiem agrāk",
  "Balvas, kas ir tikai Vaibo+ biedriem",
];

async function getGiftCode(sessionId: string, userId: string) {
  const { sb } = await getSession();
  const { data } = await sb.from("gift_codes").select("code").eq("stripe_payment_id", sessionId).eq("buyer_id", userId).maybeSingle();
  return (data?.code as string) ?? null;
}

export default async function PlusPage({ searchParams }: PageProps<"/vaibo-plus">) {
  const sp = await searchParams;
  const me = await getMe();
  const [cover, stickers] = await Promise.all([me ? getCover(me.id) : Promise.resolve([]), getAllStickers()]);
  const holo = stickers.find((s) => s.rarity === "holo") ?? stickers[0];
  const giftSession = typeof sp.dovana === "string" && sp.dovana.startsWith("cs_") ? sp.dovana : null;
  const giftCode = me && giftSession ? await getGiftCode(giftSession, me.id) : null;

  return (
    <>
      <PageHeader title="Vaibo+" icon={<Sparkle weight="fill" size={22} />} />
      <div data-color="plume" className="mx-auto w-full max-w-5xl flex-1 overflow-y-auto px-3 py-6 md:px-6">
        <section className="mb-8">
          <h2 className="font-display text-5xl leading-[0.95] font-extrabold md:text-7xl">
            <span className="block">Tas pats Vaibo.</span>
            <span className="block text-[var(--plume-ink)]">Tikai spīd.</span>
          </h2>
          <p className="mt-4 max-w-md text-muted">
            {euro(PLUS_MONTH_CENTS)} mēnesī. Grupas, pasākumi un balvas paliek bez maksas. Vaibo+ maina to, kā tu izskaties.
          </p>
        </section>

        {sp.ok === "1" && (
          <p role="status" className="mb-6 rounded-[20px] bg-plume p-5 font-display text-xl font-bold text-on-color">
            Paldies. Vaibo+ ieslēgsies, tiklīdz Stripe apstiprinās maksājumu.
          </p>
        )}
        {giftSession && (
          <div className="mb-6 rounded-[20px] bg-surface p-5">
            {giftCode ? <GiftLink url={`${serverEnv.siteUrl}/davana/${giftCode}`} /> : <p>Dāvanas kods vēl top. Atjauno lapu pēc dažām sekundēm.</p>}
          </div>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[1.3fr_1fr]">
          <PlusPreview username={me?.profile.username ?? "tavs_segvards"} cover={cover} holo={holo} />
          <section className="rounded-[20px] bg-surface p-5">
            <h2 className="font-display text-2xl font-bold">Ko dod Vaibo+</h2>
            <ul className="mt-3 space-y-2">
              {PERKS.map((p) => (
                <li key={p} className="flex items-start gap-2">
                  <Sparkle weight="fill" size={16} className="mt-1 shrink-0 text-[var(--plume-ink)]" aria-hidden />
                  {p}
                </li>
              ))}
            </ul>
            {me?.isPlus && me.profile.plus_until && (
              <p className="mt-5 rounded-[12px] bg-raised p-4 font-semibold">Tev ir Vaibo+ līdz {formatLongDate(me.profile.plus_until)}.</p>
            )}
            <div className="mt-5">
              {me ? (
                <PlusCheckout
                  enabled={flags.stripe}
                  monthLabel={`Ieslēgt par ${euro(PLUS_MONTH_CENTS)} mēnesī`}
                  gifts={GIFT_MONTHS.map((m) => ({ months: m, label: euro(GIFT_CENTS[m]) }))}
                />
              ) : (
                <ButtonLink href="/ienakt" size="lg" className="w-full">
                  Ienākt
                </ButtonLink>
              )}
            </div>
            <p className="mt-4 text-xs text-muted">Stripe testa režīms. Kartes datus redz tikai Stripe, Vaibo tos neglabā.</p>
          </section>
        </div>
      </div>
    </>
  );
}
