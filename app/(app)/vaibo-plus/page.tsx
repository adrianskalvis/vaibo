import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Gift, Sparkle } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { PlusPreview } from "@/components/plus/PlusPreview";
import { PlusCheckout } from "@/components/plus/PlusCheckout";
import { GiftLink } from "@/components/plus/GiftLink";
import { PortalButton } from "@/components/plus/PortalButton";
import { SectionNav } from "@/components/plus/story/SectionNav";
import { StickyBar } from "@/components/plus/story/StickyBar";
import { PerkCard } from "@/components/plus/story/PerkCard";
import { CompareTable } from "@/components/plus/story/CompareTable";
import { NamePreview } from "@/components/plus/previews/NamePreview";
import { CoverPreview } from "@/components/plus/previews/CoverPreview";
import { HoloPreview } from "@/components/plus/previews/HoloPreview";
import { AvatarPreview } from "@/components/plus/previews/AvatarPreview";
import { FilesPreview } from "@/components/plus/previews/FilesPreview";
import { EarlyPreview } from "@/components/plus/previews/EarlyPreview";
import { TicketsPreview } from "@/components/plus/previews/TicketsPreview";
import { GamesPreview } from "@/components/plus/previews/GamesPreview";
import { buttonClass } from "@/components/ui/Button";
import { getMe, getSession } from "@/lib/data/me";
import { getCover } from "@/lib/data/profile";
import { getAllStickers } from "@/lib/data/chat";
import { flags, serverEnv } from "@/lib/env";
import { GIFT_CENTS, GIFT_MONTHS, PLUS_MONTH_CENTS, euro } from "@/lib/stripe";
import { formatLongDate } from "@/lib/format";
import { FREE_FILE_MB, FREE_GAME_SLOTS, PLUS_EARLY_HOURS, PLUS_FILE_MB, PLUS_GAME_SLOTS, yearlySavingCents } from "@/lib/plus/perks";

export const metadata: Metadata = { title: "Vaibo+" };

async function hasSubscription(userId: string) {
  const { sb } = await getSession();
  const { data } = await sb.from("subscriptions").select("user_id").eq("user_id", userId).maybeSingle();
  return Boolean(data);
}

async function getGiftCode(sessionId: string, userId: string) {
  const { sb } = await getSession();
  const { data } = await sb.from("gift_codes").select("code").eq("stripe_payment_id", sessionId).eq("buyer_id", userId).maybeSingle();
  return (data?.code as string) ?? null;
}

function Section({ id, title, children }: { id: string; title: [string, string]; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="scroll-mt-16 pt-14">
      <h2 id={`${id}-h`} className="mb-6 font-display text-4xl leading-[0.95] font-extrabold md:text-6xl">
        <span className="block">{title[0]}</span>
        <span className="block text-[var(--plume-ink)]">{title[1]}</span>
      </h2>
      {children}
    </section>
  );
}

// Vaibo+ kā garš ritināms stāsts (BACKLOG punkts 7). Katrai priekšrocībai ir priekšskatījums, ko var pataustīt.
export default async function PlusPage({ searchParams }: PageProps<"/vaibo-plus">) {
  const sp = await searchParams;
  const me = await getMe();
  const [cover, stickers, subscribed] = await Promise.all([
    me ? getCover(me.id) : Promise.resolve([]),
    getAllStickers(),
    me && flags.stripe ? hasSubscription(me.id) : Promise.resolve(false),
  ]);
  const holo = stickers.find((s) => s.rarity === "holo") ?? stickers[0];
  const giftSession = typeof sp.dovana === "string" && sp.dovana.startsWith("cs_") ? sp.dovana : null;
  const giftCode = me && giftSession ? await getGiftCode(giftSession, me.id) : null;
  const username = me?.profile.username ?? "tavs_segvards";
  const isPlus = Boolean(me?.isPlus);

  return (
    <>
      <PageHeader title="Vaibo+" icon={<Sparkle weight="fill" size={22} />} />
      <div data-color="plume" data-plus-scroll className="flex-1 overflow-y-auto px-3 md:px-6">
        <SectionNav />
        <div className="mx-auto w-full max-w-5xl">
          <section id="sakums" aria-labelledby="sakums-h" className="scroll-mt-16 pt-8">
            {giftSession && (
              <div className="mb-6 rounded-[20px] bg-surface p-5">
                {giftCode ? <GiftLink url={`${serverEnv.siteUrl}/davana/${giftCode}`} /> : <p>Dāvanas kods vēl top. Atjauno lapu pēc dažām sekundēm.</p>}
              </div>
            )}
            <div className="grid items-center gap-6 lg:grid-cols-[1fr_1.1fr]">
              <div>
                <h2 id="sakums-h" className="font-display text-5xl leading-[0.95] font-extrabold md:text-7xl">
                  <span className="block">Tavs profils</span>
                  <span className="block text-[var(--plume-ink)]">ar Vaibo+</span>
                </h2>
                <p className="mt-4 max-w-md text-muted">
                  {euro(PLUS_MONTH_CENTS)} mēnesī. Grupas, pasākumi un balvas paliek bez maksas. Vaibo+ maina to, kā tu izskaties, un pasākumiem tu piesakies {PLUS_EARLY_HOURS} h agrāk.
                </p>
                {isPlus && me?.profile.plus_until && (
                  <p className="mt-4 rounded-[12px] bg-raised p-4 font-semibold">Tev ir Vaibo+ līdz {formatLongDate(me.profile.plus_until)}.</p>
                )}
                <div id="plus-hero-actions" className="mt-6 flex flex-wrap gap-2">
                  <a href="#plans" className={buttonClass({ size: "lg" })}>
                    <Sparkle weight="fill" size={18} aria-hidden /> {isPlus ? "Pagarināt" : "Ieslēgt"}
                  </a>
                  <a href="#davana" className={buttonClass({ variant: "secondary", size: "lg" })}>
                    <Gift weight="fill" size={18} aria-hidden /> Uzdāvināt
                  </a>
                </div>
              </div>
              <PlusPreview username={username} cover={cover} holo={holo} />
            </div>
          </section>

          <Section id="jaunumi" title={["Kas jauns", "Vaibo+"]}>
            <div className="grid gap-4 md:grid-cols-2">
              <PerkCard id="holo" color="debess" title="Holo uzlīme" text="Velc uzlīmi, un atspīdums griežas līdzi." stacked>
                <HoloPreview sticker={holo} />
              </PerkCard>
              <PerkCard id="avatar" color="saule" title="Kustīgs avatārs" text="Pieskaries avatāram, un tas pakustas." soon stacked>
                <AvatarPreview username={username} />
              </PerkCard>
            </div>
          </Section>

          <Section id="labakais" title={["Ko tu vēl dabū", "ar Vaibo+"]}>
            <div className="space-y-4">
              <PerkCard id="name" color="plume" title="Tavs vārds čatā citā krāsā" text="Pārslēdz un paskaties, kā tevi redz grupas čatā.">
                <NamePreview username={username} />
              </PerkCard>
              <PerkCard id="cover" color="zale" title="Vākam vēl divas krāsas: ogle un plūme" text="Izvēlies krāsu un paskaties uz sava vāka." flip>
                <CoverPreview cover={cover} />
              </PerkCard>
              <PerkCard id="early" color="debess" title={`Pasākumiem piesakies ${PLUS_EARLY_HOURS} h agrāk`} text="Pavelc laiku un redzi, kad poga atveras tev un kad pārējiem.">
                <EarlyPreview />
              </PerkCard>
              <PerkCard id="tickets" color="kirsis" title="Izlozē tev ir divas biļetes" text="Spied “Piedalīties” un saskaiti biļetes." flip>
                <TicketsPreview />
              </PerkCard>
              <PerkCard
                id="files"
                color="saule"
                title={`Faili čatā līdz ${PLUS_FILE_MB} MB`}
                text={`Bez Vaibo+ čatā var sūtīt failus līdz ${FREE_FILE_MB} MB. Pavelc izmēru un pārbaudi.`}
                soon
              >
                <FilesPreview />
              </PerkCard>
              <PerkCard
                id="games"
                color="zale"
                title={`${PLUS_GAME_SLOTS} vietas tavām spēlēm`}
                text={`Bez Vaibo+ var publicēt ${FREE_GAME_SLOTS} spēles. Publicē un skaties, kad vietas beidzas.`}
                soon
                flip
              >
                <GamesPreview />
              </PerkCard>
            </div>
          </Section>

          <Section id="plans" title={["Cik tas", "maksā"]}>
            {subscribed && <PortalButton />}
            <PlusCheckout
              subscribed={subscribed}
              enabled={flags.stripe}
              signedIn={Boolean(me)}
              month={{ price: euro(PLUS_MONTH_CENTS) }}
              year={{ price: euro(GIFT_CENTS[12]), saving: euro(yearlySavingCents(PLUS_MONTH_CENTS, GIFT_CENTS[12])) }}
              gifts={GIFT_MONTHS.map((m) => ({ months: m, label: euro(GIFT_CENTS[m]) }))}
            />
            <p className="mt-4 text-xs text-muted">Stripe testa režīms. Kartes datus redz tikai Stripe, Vaibo tos neglabā.</p>
          </Section>

          <Section id="salidzini" title={["Bez un ar", "Vaibo+"]}>
            <CompareTable />
          </Section>

          <section aria-labelledby="beigas-h" className="pt-16 pb-4 text-center">
            <h2 id="beigas-h" className="font-display text-3xl font-extrabold md:text-5xl">
              Ieslēdz sev vai uzdāvini draugam
            </h2>
            <p className="mx-auto mt-3 max-w-md text-muted">Grupas, čats, pasākumi un balvas paliek visiem bez maksas. Vaibo+ pieliek krāsainu vārdu, holo uzlīmes, divas vāka krāsas, divas biļetes izlozē un pieteikšanos {PLUS_EARLY_HOURS} h agrāk.</p>
          </section>
        </div>
        <StickyBar isPlus={isPlus} price={euro(PLUS_MONTH_CENTS)} />
      </div>
    </>
  );
}
