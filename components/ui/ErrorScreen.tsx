"use client";

import { useEffect } from "react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { MascotSlot } from "@/components/ui/MascotSlot";

// Kopīgs saturs app/error.tsx un app/(app)/error.tsx. Kļūdas tekstu lietotājam nerāda, tikai digest žurnālam.
export function ErrorScreen({ error, retry, fullPage }: { error: unknown; retry: () => void; fullPage: boolean }) {
  useEffect(() => {
    const digest = typeof error === "object" && error && "digest" in error ? String(error.digest) : undefined;
    console.error("Lapas kļūda", digest ?? (error instanceof Error ? error.name : "nezināma"));
  }, [error]);

  return (
    <main className={`grid place-items-center px-5 py-10 ${fullPage ? "min-h-dvh" : "flex-1"}`}>
      <div className="w-full max-w-sm">
        <MascotSlot mood="ups" size={120} className="-mb-2 -ml-5" />
        <h1 className="mt-8 font-display text-4xl leading-[0.95] font-extrabold">
          <span className="block text-[var(--saule-ink)]">Lapa</span>
          <span className="block">neielādējās</span>
        </h1>
        <p className="mt-4 text-lg">Pamēģini vēlreiz. Ja tas nepalīdz, atver sākumlapu.</p>
        <div className="mt-6 flex flex-col gap-3">
          <Button size="lg" onClick={retry}>
            Mēģināt vēlreiz
          </Button>
          <ButtonLink href="/" variant="ghost" size="lg">
            Atvērt sākumlapu
          </ButtonLink>
        </div>
      </div>
    </main>
  );
}
