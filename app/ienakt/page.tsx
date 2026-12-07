import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { DiscordLogo, GithubLogo, GoogleLogo } from "@phosphor-icons/react/dist/ssr";
import { signInWith } from "@/lib/actions/auth";
import { flags } from "@/lib/env";
import { getMe, getSession } from "@/lib/data/me";
import { landingPath } from "@/lib/data/landing";
import { Sticker } from "@/components/ui/Sticker";

export const metadata: Metadata = { title: "Ienākt" };

const PROVIDERS = [
  { id: "discord", label: "Ienākt ar Discord", Icon: DiscordLogo, className: "bg-debess text-on-color" },
  { id: "github", label: "Ienākt ar GitHub", Icon: GithubLogo, className: "bg-text text-bg" },
  { id: "google", label: "Ienākt ar Google", Icon: GoogleLogo, className: "bg-raised text-text" },
] as const;

const ERRORS: Record<string, string> = {
  discord: "Discord ienākšana vēl nav ieslēgta. Pamēģini citu pogu.",
  github: "GitHub ienākšana vēl nav ieslēgta. Pamēģini citu pogu.",
  google: "Google ienākšana vēl nav ieslēgta. Pamēģini citu pogu.",
  sesija: "Ienākšana neizdevās. Pamēģini vēlreiz.",
  kods: "Ienākšana tika pārtraukta. Pamēģini vēlreiz.",
};

export default async function SignInPage({ searchParams }: PageProps<"/ienakt">) {
  const me = await getMe();
  if (me) redirect(await landingPath((await getSession()).sb, me.id));
  const { kluda } = await searchParams;
  const error = typeof kluda === "string" ? ERRORS[kluda] : undefined;

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden px-5 py-10">
      <div className="pointer-events-none absolute inset-0 hidden md:block" aria-hidden>
        <div className="absolute top-[12%] left-[10%]">
          <Sticker sticker={{ slug: "terminalis", name: "" }} size={120} />
        </div>
        <div className="absolute right-[12%] bottom-[14%]">
          <Sticker sticker={{ slug: "kafija", name: "" }} size={110} />
        </div>
        <div className="absolute top-[18%] right-[16%]">
          <Sticker sticker={{ slug: "blakts", name: "" }} size={90} />
        </div>
      </div>
      <div className="relative w-full max-w-sm">
        <Link href="/" className="font-display text-2xl font-extrabold">
          Vaibo
        </Link>
        <h1 className="mt-8 font-display text-5xl leading-[0.95] font-extrabold">
          <span className="block text-[var(--saule-ink)]">Izvēlies vienu.</span>
          <span className="block">Un tu esi iekšā.</span>
        </h1>
        <p className="mt-4 text-muted">Pēc tam izvēlies, kas tev patīk, un dabū pirmo uzlīmi. Kopā 60 sekundes.</p>
        {error && (
          <p className="mt-5 rounded-[12px] bg-surface p-3 text-sm font-medium" role="alert">
            {error}
          </p>
        )}
        <div className="mt-8 space-y-3">
          {PROVIDERS.map(({ id, label, Icon, className }) => (
            <form key={id} action={signInWith.bind(null, id)}>
              <button className={`flex min-h-16 w-full items-center justify-center gap-3 rounded-[12px] text-lg font-semibold transition-transform active:scale-[0.98] ${className}`}>
                <Icon weight="fill" size={26} aria-hidden />
                {label}
              </button>
            </form>
          ))}
        </div>
        {flags.devLogin && (
          <p className="mt-6 text-center text-sm text-muted">
            Izstrādē:{" "}
            <Link href="/dev-login" className="font-semibold text-text underline">
              testa ienākšana
            </Link>
          </p>
        )}
        <p className="mt-8 text-xs text-muted">Mēs neglabājam dzimšanas datumu un kartes datus. Privātu ziņu starp diviem cilvēkiem nav.</p>
      </div>
    </main>
  );
}
