import type { Metadata } from "next";
import Link from "next/link";
import { Gift } from "@phosphor-icons/react/dist/ssr";
import { RedeemGift } from "@/components/plus/RedeemGift";
import { ButtonLink } from "@/components/ui/Button";
import { getMe, getSession } from "@/lib/data/me";

export const metadata: Metadata = { title: "Dāvana", robots: { index: false } };

const CODE = /^[A-F0-9]{10}$/;

interface GiftInfo {
  months: number;
  redeemed: boolean;
  buyer: string | null;
}

async function getGiftInfo(code: string): Promise<GiftInfo | null> {
  if (!CODE.test(code)) return null;
  const { sb } = await getSession();
  const { data, error } = await sb.rpc("rpc_gift_info", { p_code: code });
  if (error) console.error("getGiftInfo", error.message);
  return (data as GiftInfo[] | null)?.[0] ?? null;
}

// Draugs atver saiti un spiež "Paņemt". Viesis redz, kas dāvināja, un ienāk.
export default async function GiftPage({ params }: PageProps<"/davana/[kods]">) {
  const { kods } = await params;
  const code = decodeURIComponent(kods).trim().toUpperCase();
  const [info, me] = await Promise.all([getGiftInfo(code), getMe()]);

  return (
    <main data-color="plume" className="mx-auto flex min-h-dvh w-full max-w-lg flex-col justify-center px-5 py-10">
      <div className="rounded-[20px] bg-plume p-8 text-on-color">
        <Gift weight="fill" size={48} aria-hidden />
        {info ? (
          <>
            <h1 className="mt-4 font-display text-4xl leading-tight font-extrabold">
              {info.buyer ?? "Kāds"} tev uzdāvināja Vaibo+ uz {info.months} {info.months === 1 ? "mēnesi" : "mēnešiem"}.
            </h1>
            <div className="mt-6">
              {info.redeemed ? (
                <p className="font-semibold">Šis kods jau ir paņemts.</p>
              ) : me ? (
                <RedeemGift code={code} />
              ) : (
                <ButtonLink href="/ienakt" size="lg" className="!bg-on-color !text-[var(--plume)]">
                  Ienākt un paņemt
                </ButtonLink>
              )}
            </div>
          </>
        ) : (
          <>
            <h1 className="mt-4 font-display text-4xl leading-tight font-extrabold">Tāda dāvanas koda nav</h1>
            <p className="mt-3 font-medium">Pārbaudi, vai saite nokopēta līdz galam.</p>
          </>
        )}
      </div>
      <Link href="/" className="mt-6 text-center text-sm text-muted hover:text-text">
        Uz Vaibo
      </Link>
    </main>
  );
}
