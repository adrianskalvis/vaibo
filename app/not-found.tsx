import type { Metadata } from "next";
import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { MascotSlot } from "@/components/ui/MascotSlot";

export const metadata: Metadata = { title: "Lapa nav atrasta", robots: { index: false } };

// 404 visai vietnei. Vaibiņš "ups" (BACKLOG punkts 33).
export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center px-5 py-10">
      <div className="w-full max-w-sm">
        <Link href="/" className="font-display text-2xl font-extrabold">
          Vaibo
        </Link>
        <MascotSlot mood="ups" size={120} className="mt-6 -mb-2 -ml-5" />
        <h1 className="mt-8 font-display text-5xl leading-[0.95] font-extrabold">
          <span className="block text-[var(--saule-ink)]">Šādas lapas</span>
          <span className="block">nav</span>
        </h1>
        <p className="mt-5 text-lg">Saite ir veca vai ar drukas kļūdu. Grupa varbūt ir pārdēvēta.</p>
        <div className="mt-8 flex flex-col gap-3">
          <ButtonLink href="/" size="xl">
            Atvērt sākumlapu
          </ButtonLink>
          <ButtonLink href="/atklat" variant="ghost" size="lg">
            Atrast grupu
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
