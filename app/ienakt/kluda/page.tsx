import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { Sticker } from "@/components/ui/Sticker";
import { PROVIDER_NAMES, errorText, parseReason } from "@/lib/auth/errors";
import { isOAuthProvider } from "@/lib/auth/providers";
import { MascotSlot } from "@/components/ui/MascotSlot";

export const metadata: Metadata = { title: "Ienākšana neizdevās", robots: { index: false } };

// Viena lapa visām ienākšanas kļūdām. URL parametri tiek salīdzināti ar sarakstu, brīvs teksts netiek rādīts.
export default async function SignInErrorPage({ searchParams }: PageProps<"/ienakt/kluda">) {
  const { iemesls, kas } = await searchParams;
  const reason = parseReason(iemesls);
  const provider = isOAuthProvider(kas) ? PROVIDER_NAMES[kas] : null;

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-5 py-10">
      <div className="pointer-events-none absolute inset-0 hidden md:block" aria-hidden>
        <div className="absolute top-[14%] right-[14%]">
          <Sticker sticker={{ slug: "kafija", name: "" }} size={110} />
        </div>
        <div className="absolute bottom-[16%] left-[12%]">
          <Sticker sticker={{ slug: "blakts", name: "" }} size={96} />
        </div>
      </div>
      <div className="relative w-full max-w-sm">
        <Link href="/" className="font-display text-2xl font-extrabold">
          Vaibo
        </Link>
        <MascotSlot mood="ups" size={120} className="mt-6 -mb-2 -ml-5" />
        <h1 className="mt-8 font-display text-5xl leading-[0.95] font-extrabold">
          <span className="block text-[var(--saule-ink)]">Ienākšana</span>
          <span className="block">neizdevās</span>
        </h1>
        <p className="mt-5 text-lg" role="alert" data-reason={reason}>
          {errorText(reason, provider)}
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <ButtonLink href="/ienakt" size="xl">
            Ienākt vēlreiz
          </ButtonLink>
          <ButtonLink href="/" variant="ghost" size="lg">
            Atvērt sākumlapu
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
