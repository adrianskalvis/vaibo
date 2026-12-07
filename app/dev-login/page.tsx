import { notFound } from "next/navigation";
import { flags } from "@/lib/env";
import { DevLoginForm } from "./DevLoginForm";

export const metadata = { title: "Testa ienākšana", robots: { index: false } };

// Tikai NODE_ENV=development. Produkcijā lapa neeksistē.
export default async function DevLoginPage({ searchParams }: PageProps<"/dev-login">) {
  if (!flags.devLogin) notFound();
  const { next } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center p-6">
      <div className="w-full max-w-sm space-y-4">
        <h1 className="font-display text-3xl font-extrabold">Testa ienākšana</h1>
        <p className="text-sm text-muted">Ieraksti segvārdu. Ja tāda lietotāja nav, to izveido ar servisa atslēgu. Strādā tikai izstrādē.</p>
        <DevLoginForm next={typeof next === "string" ? next : ""} />
      </div>
    </main>
  );
}
