# Vaibo nakts būve: progress

Sākts 07.12.2026. 17:15. Uzdevums: `docs/NAKTS_BUVE.md`.

## Izdarīts
- 0. posms: vide pārbaudīta, režīms B, Supabase projekts izveidots, lokāls Postgres 16 testiem.

## Procesā
- 1. posms (atsauces) un 2. posms (pamats).

## Nākamais
- 3. posms datubāze (`db-sargs`) paralēli ar 4. posmu karkasu.

## Lēmumi
- Datubāzes režīms B. Docker nav, `npx supabase projects list` strādā.
- Supabase projekts `vaibo`, ref `elsqsvmolqmyyruogkau`, reģions eu-central-1. URL `https://elsqsvmolqmyyruogkau.supabase.co`.
- Datubāzes parole ģenerēta ar `openssl rand`, glabājas tikai `.env.local` (`SUPABASE_DB_PASSWORD`). Savienojums caur pooler `aws-0-eu-central-1.pooler.supabase.com:5432`.
- Lokāls Postgres 16 (Homebrew `postgresql@16`) darbojas no mapes `.pgdata` portā 54329, tikai `supabase/test.sql`. Nav reģistrēts kā sistēmas serviss. Palaišana: `npm run db:local`.
- Next.js 16.5.1 (App Router, Turbopack), React 19.3, Tailwind 4.3.
- `esbuild` instalēšanas skripts atļauts ar `npm install-scripts approve esbuild` (vajag `tsx`).
- Vercel CLI nav pieteicies: priekšskatījuma izvietošana tiek izlaista.
- Stripe CLI ir konfigurēts (konts `acct_1Ug2jRJ579Fr1hf7`). Lieto tikai testa režīmu.
- Discord, GitHub, Google OAuth atslēgu nav. Testē ar `/dev-login` (e-pasts un parole, izveidoti ar servisa atslēgu).

## Adrianam jāizdara
- `npx vercel login`, ja gribi priekšskatījumu.
- Discord, GitHub, Google OAuth atslēgas pēc `docs/DISCORD_SETUP.md`. Callback: `https://elsqsvmolqmyyruogkau.supabase.co/auth/v1/callback`.
