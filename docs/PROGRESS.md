# Vaibo nakts būve: progress

Sākts 07.12.2026. 17:15. Uzdevums: `docs/NAKTS_BUVE.md`. Repozitorijs: privāts `github.com/adrianskalvis/vaibo`.

## Izdarīts
- 0. posms: vide pārbaudīta, režīms B, Supabase projekts izveidots, lokāls Postgres 16 testiem.
- 1. posms: `docs/REFERENCES.md` (Hack Club, Discord, Coolors un citi). Secinājumi ielikti dizainā: plakanas krāsu kartītes, divrindu virsraksti divās krāsās, vietu skaits kartītes stūrī, balta XP cenas zīme.
- 2. posms: Next.js 16, Tailwind tokeni no `docs/DIZAINS.md`, fonti Bricolage Grotesque un Lexend, pamata komponentes (`components/ui`), 12 SVG uzlīmes `public/stickers/`.
- 3. posms: 4 migrācijas `supabase/migrations/` (kanāli, čats, reakcijas, uzlīmes, vāks, Vaibo+, dāvanu kodi, rezerves kopiju žurnāls, RLS, skati viesim). Uzlikts uz mākoņa. `supabase/test.sql`: 38 testi, 0 kļūdu (`npm run db:test`).
- 4. posms: Discord izkārtojums. Kreisajā malā grupas, blakus kanāli, vidū saturs, labajā malā biedri ar klātbūtni. 390 px: apakšējā josla ar 4 vietām un grupu Sheet.
- 5. posms, visas 11 funkcijas:
  1. Čats ar Realtime, atbildēm, reakcijām ar uzlīmēm, `/so` Stack Overflow meklēšanu, "Ziņot" katrai ziņai.
  2. Forums: kārtošana Aktīvās, Jaunās, Balsis, līdz 3 birkām, balsošana, atbildes.
  3. Pasākumi ar vietu skaitītāju, rindu un biļetēm `/mani-pasakumi` (vārds un vietas numurs).
  4. Profils kā vāks `/u/[segvārds]`: velc, groz, mēro, saglabā. Citi redz.
  5. Ienākšana `/ienakt/sakums`: intereses, 3 grupas ar "Iekšā", pirmā uzlīme uz vāka.
  6. Projekti ar GitHub saiti, pārbaude administrēšanā, uzlīme "ship it".
  7. Vaibo+ `/vaibo-plus`: pirms un pēc pārslēgs, Stripe Checkout testa režīmā, dāvana uz 1, 3 vai 12 mēnešiem ar saiti `/davana/[kods]`.
  8. Balvas `/balvas`: plaukts ar XP cenām, izloze ar atskaiti, nedēļas tops, sēriju balvas.
  9. Grupas `/atklat` un `/jauna-grupa`: publiskas un privātas, ielūguma kods, pieteikumi.
  10. Administrēšana `/admin`: ziņojumi, projekti, kapteiņi (5 lodziņi), maksājumi, pēdējā rezerves kopija, demo dzēšana.
  11. Discord: pievienošana serverim un grupas loma pēc ienākšanas ar Discord, webhook paziņojumi par tēmām, pasākumiem un projektiem. Izslēgts, kamēr nav atslēgu.
- 6. posms: sākumlapa pēc B varianta. Vāks ar 9 velkamām uzlīmēm, kas uzkrīt, "Šonedēļ" ar īstu vietu skaitu, balvu plaukts, 5 svaigākās tēmas, Vaibo+ pārslēgs, viens noslēguma teikums. Visi saraksti no datubāzes.
- Stripe testa produkts "Vaibo+" (2,99 € mēnesī) izveidots ar Stripe CLI. Abu Checkout sesiju formas pārbaudītas testa režīmā.
- `npm run build`: 19 maršruti, 0 kļūdu.

## Procesā
- 7. posms: demo dati (`scripts/demo/`, aģents).

## Nākamais
- 8. posms: Playwright e2e un ekrānuzņēmumi 390 un 1440 px, tumšais un gaišais, `dizaina-qa`, `drosibas-audits`, Lighthouse, pg_dump GitHub Action, README.

## Lēmumi
- Datubāzes režīms B. Docker nav, `npx supabase projects list` strādā.
- Supabase projekts `vaibo`, ref `elsqsvmolqmyyruogkau`, reģions eu-central-1. URL `https://elsqsvmolqmyyruogkau.supabase.co`.
- Datubāzes parole ģenerēta ar `openssl rand`, glabājas tikai `.env.local` (`SUPABASE_DB_PASSWORD`). Savienojums caur pooler `aws-0-eu-central-1.pooler.supabase.com:5432`.
- Lokāls Postgres 16 (Homebrew `postgresql@16`) darbojas no mapes `.pgdata` portā 54329, tikai `supabase/test.sql`. Nav reģistrēts kā sistēmas serviss. Palaišana: `npm run db:local`.
- Next.js 16.5.1 (App Router, Turbopack), React 19.3, Tailwind 4.3.
- `esbuild` instalēšanas skripts atļauts ar `npm install-scripts approve esbuild` (vajag `tsx`).
- Vercel CLI nav pieteicies: priekšskatījuma izvietošana tiek izlaista.
- Stripe CLI ir pieteicies testa kontā. Lieto tikai testa režīmu, `livemode: false` pārbaudīts katrā atbildē.
- Discord, GitHub, Google OAuth atslēgu nav. Testē ar `/dev-login` (e-pasts un parole, izveidoti ar servisa atslēgu, strādā tikai `NODE_ENV=development`).
- `cacheComponents` izslēgts: katra lietotnes lapa lasa sesijas sīkdatni, tāpēc statiskas daļas gandrīz nav.
- Viesis lasa publisko grupu forumu un pasākumus caur skatiem. Čats viesim ir slēgts, jo NAKTS_BUVE.md viesim min tikai forumu un pasākumus, un čatā raksta nepilngadīgie.
- `reports.target_type` papildināts ar `message` (migrācija v3, tests 38), lai "Ziņot" ir katrai čata ziņai.
- Grupas izveidotāju par administratoru padara datubāzes trigeris. Servera darbība to nedublē.
- Cenas: Vaibo+ 2,99 € mēnesī, dāvana 2,99 €, 7,99 € vai 24,99 €. Dāvanas summu webhook salīdzina ar cenu serverī.
- Dāvanas kods piesaistīts Checkout sesijas ID (`gift_codes.stripe_payment_id`). Pēc apmaksas lapa `/vaibo-plus?dovana=cs_...` parāda saiti pircējam (RLS: pircējs redz savus kodus).
- Abonementu pagarina webhook `invoice.paid` (arī katru nākamo mēnesi). `record_payment` ar unikālu `stripe_id` padara dubultu notikumu nekaitīgu.
- Vaibo+ lapā uzskaitītas tikai priekšrocības, kas kodā strādā. GIF čatā nav uztaisīts, tāpēc tas nav minēts.
- Sākumlapas apakšā "Kods GitHub" ved uz privātu repozitoriju. Ja to atver publiski, saite strādās.
- Adrese balvām netiek glabāta profilā. To pajautā administrators.

## Adrianam jāizdara
- `.env.local`: `STRIPE_SECRET_KEY=sk_test_...` no Stripe Dashboard (Developers, API keys, testa režīms). Bez tās Vaibo+ pogas ir izslēgtas. `STRIPE_PRICE_VAIBO_PLUS` jau ir ierakstīts.
- Webhook lokāli: `stripe listen --forward-to localhost:3000/api/stripe/webhook`, izdrukāto `whsec_...` ieliec `.env.local` kā `STRIPE_WEBHOOK_SECRET`.
- `npx vercel login`, ja gribi priekšskatījumu.
- Discord, GitHub, Google OAuth atslēgas pēc `docs/DISCORD_SETUP.md`. Callback: `https://elsqsvmolqmyyruogkau.supabase.co/auth/v1/callback`.
- Sevi padarīt par globālo administratoru: Supabase SQL logā `update profiles set is_global_admin = true where username = 'tavs_segvards';`.
