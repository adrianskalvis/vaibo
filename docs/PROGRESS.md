# Vaibo nakts būve: progress

**Publiskā adrese: https://vaibo.vercel.app** (Vercel projekts `vaibo`, produkcija uzlikta 13.12.)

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
- 7. posms: `npm run demo:seed` (apmēram 135 s) un `npm run demo:reset` (apmēram 10 s). Mākonī ir: 40 demo lietotāji, 8 grupas (5 publiskas, 3 privātas), 14 nākamie pasākumi, 60 tēmas ar 156 atbildēm, 15 līdz 22 ziņas katrā čatā, 15 projekti (3 gaida pārbaudi), 8 balvas, 1 izloze, uzdevumi 60 dienām uz priekšu, 3 ziņojumi. "Discord bots vienā vakarā" ir 2 brīvas vietas, "Python darbnīca: pirmais Telegram bots" ir pilna ar 3 rindā. Uzdevumu atbildes testēšanai: `scripts/demo-quest-answers.md` (šodien `obiav`).
- 8. posms:
  - `npm run test:e2e`: viens Playwright tests visai plūsmai (viesis, ienākšana, intereses, grupa, ziņa čatā, pasākums ar skaitītāja maiņu, uzdevums, balvu plaukts, uzlīme uz vāka). Iziet 12 s.
  - `npm run db:test`: 41 tests, 0 kļūdu.
  - Drošības audits: 0 kritisku, 0 augstu. 3 vidējie izlaboti ar migrāciju v4 (Vaibo+ vāka krāsas pārbauda trigeris, `demo_url` tikai https, projektu var iesniegt tikai savā grupā) un `devLogin` saite pieņem tikai lokālu ceļu.
  - Lighthouse pieejamība: 100 uz `/`, `/atklat`, `/balvas`.
  - `npm run screens`: 44 ekrānuzņēmumi `docs/screens/` (11 lapas, 390 un 1440 px, tumšais un gaišais).
  - `.github/workflows/backup.yml`: `pg_dump` reizi diennaktī, izslēgts līdz `BACKUP_ENABLED=true`.
  - README ar palaišanu 3 komandās.
- Pārbaudot atrastās un izlabotās kļūdas: ienākšana ar `/dev-login` atstāja adresi `/sakums` un nākamā darbība saņēma 405; profila lapa un sākumlapa krita, jo servera kods sauca klienta funkcijas; vāks rādīja 0 uzlīmes nepareiza vaicājuma dēļ; viesis neredzēja uzlīmes; hidratācijas nesakritības `SeatMeter` un sākumlapas uzlīmēs.

- `dizaina-qa` atrada 25 problēmas 44 ekrānuzņēmumos. Izlabotas 21: testa lietotāji čatā, Vaibo+ lapas izkārtojums 390 px, ienākšanas lapas uzlīmes ārpus ekrāna, izstrādātāja piezīme lietotājam, atspējoto pogu kontrasts, viesis neredzēja kanālus (migrācija v6, tests 42), tukša biedru kolonna viesim, gaišā režīma vāks, divas pogas pirmajā ekrānā, uzdevums augšējā joslā, pogas 44 px telefonā, "Palikusi 1 vieta", "Atrast" cilne, pēdiņas, noslēguma teikums.
- `tekstu-redaktors`: 676 demo teksti pārbaudīti, 49 laboti (arī 8 tehniski nepareizi foruma atbilžu apgalvojumi). Demo dati iesēti no jauna.
- `npm run test:cleanup` dzēš e2e un ekrānuzņēmumu testa lietotājus. To palaiž e2e testa beigās un `npm run screens` beigās.

## Kas strādā, kas ne, kas ir demo
- Strādā bez papildu atslēgām: viesa skats, `/dev-login`, intereses un pirmā uzlīme, grupas, čats ar Realtime, forums ar balsīm, pasākumi ar vietu skaitu un rindu, projekti ar pārbaudi, uzdevumi un sērija, balvas un izloze, vāks, profili, administrēšana, demo dati.
- Nestrādā, kamēr nav atslēgu: Vaibo+ pirkšana un dāvanas (Stripe `sk_test_`), ienākšana ar Discord, GitHub un Google (OAuth), Discord paziņojumi (webhook), rezerves kopijas GitHub Action (`BACKUP_ENABLED`).
- Demo: visi lietotāji ar `@demo.vaibo.test`, viņu grupas, tēmas, ziņas, projekti, pasākumi, ziņojumi. Viss ar `is_demo`, dzēš `npm run demo:reset`.
- Nav izdarīts: Vercel priekšskatījums (nav pieteikšanās), 4 `dizaina-qa` gaumes punkti (3 vienādas statistikas flīzes profilā, lielais vāks ar vienu uzlīmi, 6 vienādas pasākumu kartītes, Vaibo+ priekšrocību saraksts ar ikonām), audita zemie punkti (ātruma ierobežojumi, atmaksas webhook).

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

- Viesis uzlīmju katalogu lasa caur skatu `public_stickers` (migrācija v5), kā visas jaunās tabulas.
- `prefers-reduced-motion` apstrādā viens `MotionConfig reducedMotion="user"` saknē. Komponentes vairs nezarojas pēc `useReducedMotion` sākuma stāvoklī, citādi serveris un pārlūks rādīja atšķirīgu HTML.
- Teksts uz krāsainām kartītēm ir pilnā krāsā bez caurspīdīguma: 80% tumšs teksts uz plūmes bija 4,1:1.
- Demo skripts atsevišķā transakcijā īslaicīgi izslēdz `messages_guard_update` un uz brīdi padara vienu demo lietotāju par globālo administratoru (projektu apstiprināšanai). Pēc palaišanas pārbaudīts: trigeris ieslēgts, globālo administratoru 0.
- Vercel priekšskatījums izlaists: `vercel whoami` saka "Logged out".
- Drošības audita zemie punkti atstāti: nav ātruma ierobežojuma `/api/so` un dāvanu kodu pārbaudei, webhook neapstrādā atmaksu (atmaksāts dāvanas kods paliek derīgs). Dāvanu kodu ir 2^40, minēšana pie 100 pieprasījumiem sekundē prasa mēnešus.

## Nakts 2
Sākta 07.12. 23:39, beidzas 08.12. 07:39. Darbs pēc `docs/NAKTS_CIKLS.md` un `docs/BACKLOG.md`.

### Cikls 1 (23:40–23:52): punkti 0 un 1
- Punkts 0: tags `prototips-v1` uz `59f6169`, nosūtīts uz GitHub.
- Punkts 1: virsraksti bez saukļiem. 24 teksti 15 failos. Izkārtojums nav mainīts. E2e atlasītāji pārrakstīti uz jaunajiem virsrakstiem.
- 390 px mērījums: "Par projektu" bija 354 px platumā 350 px laukumā un lūza 3 rindās. Sākumlapas virsraksts telefonā tagad 56 px (bija 60 px), noslēgums 44 px (bija 48 px).
- `tekstu-redaktors` izlaboja 3 nepatiesus apgalvojumus: XP par pasākumiem nedod, pa pastu nāk tikai uzlīmju paka un hūdijs, vietu skaits ir kartītes apakšā.
- `dizaina-qa` uz 20 ekrānuzņēmumiem: 3 virsraksti telefonā lūza 3 un vairāk rindās (sākumlapa, noslēgums, Vaibo+). Visi 3 izlaboti, pēc tam katrs ir 2 rindās. Kontrasts visur vismaz 5,33:1.
- Pārbaudes: `npm run build` bez kļūdām, `npm run test:e2e` 1 no 1. Datubāze nav mainīta, `db:test` nevajag.
- Dokumentācija: `docs/dokumentacijai/IZMAINAS.md` 1. un 2. nodaļa, 5 attēli `docs/dokumentacijai/atteli/`.
- Nekas neizdevās. Adrianam nekas nav jādara.

| Vieta | Bija | Tagad |
| --- | --- | --- |
| Sākumlapa, galvenais | Uztaisi. Dabū uzlīmi. | Par projektu dabū uzlīmi |
| Sākumlapa, pasākumi | Šonedēļ / Drīzumā | Kas notiek šonedēļ / Kas notiks drīzumā |
| Sākumlapa, pasākumi, apakšteksts | Vietu skaits ir īsts. Kad beidzas, beidzas. | Kartītes apakšā redzi, cik vietas vēl ir brīvas. |
| Sākumlapa un `/balvas` | Tu uztaisi. Mēs atsūtām. | Ko var dabūt par XP |
| Sākumlapa un `/balvas`, apakšteksts | XP par uzdevumiem un projektiem. Iztērē tos šeit. | XP dod uzdevumi un projekti. Uzlīmju paku un hūdiju atsūta pa pastu. |
| Sākumlapa, tēmas | Par ko runā | Par ko šobrīd runā |
| Sākumlapa, Vaibo+ | Tas pats Vaibo. Tikai spīd. | Kā izskatās Vaibo+ |
| `/vaibo-plus` | Tas pats Vaibo. Tikai spīd. | Tavs profils ar Vaibo+ |
| Sākumlapa, noslēgums | Nāc iekšā. Uztaisi kaut ko līdz piektdienai. | Uztaisi kaut ko līdz piektdienai |
| `/atklat` | Atrodi savējos. Vai uztaisi grupu. | Atrodi grupu vai uztaisi savu |
| `/ienakt` | Izvēlies vienu. Un tu esi iekšā. | Ienāc ar kontu, kas tev jau ir |
| `/davana`, nederīgs kods | Tāda koda nav. Pārbaudi saiti. | Tāda dāvanas koda nav (zem tā: Pārbaudi, vai saite nokopēta līdz galam.) |
| Ienākšana, 1. solis | Čau, {segvārds}. Kas tev patīk? | Kas tev patīk, {segvārds}? |
| Ienākšana, 2. solis | Trīs grupas tev. | Šīs grupas tev varētu patikt |
| Ienākšana, 3. solis | Tava pirmā uzlīme. | Tava pirmā uzlīme |
| Čats, viesa josla | Tu skaties no malas. Iekšā, lai rakstītu. | Čatā raksta grupas biedri. Spied "Iekšā", lai pievienotos. ("Pieteikties" privātā grupā) |
| Projekti, josla | Uztaisi projektu. Dabū 50 XP un uzlīmi. | Par apstiprinātu projektu dabū 50 XP un uzlīmi. |
| Augšējā josla, uzdevums | Šodien izdarīts. Rīt nāk nākamais. | Šodienas uzdevums izdarīts, nākamais būs rīt. |
| Pasākums, pieteikšanās | Tu esi iekšā. Vieta nr. {n}. | Tu esi iekšā, tev ir {n}. vieta. |
| Vaibo+, dāvana | Dāvana gatava. Nosūti šo saiti draugam. | Šo saiti nosūti draugam |
| Vaibo+, koda ievade | Gatavs. Vaibo+ tev ir līdz {datums}. | Vaibo+ tev ir līdz {datums} |
| Vaibo+, pēc apmaksas | Paldies. Vaibo+ ieslēgsies, tiklīdz Stripe apstiprinās maksājumu. | Vaibo+ ieslēgsies, tiklīdz Stripe apstiprinās maksājumu. |
| Balvas, pēc pasūtīšanas | Pasūtīts. Kamēr gaidi, uztaisi vēl kaut ko. | Pasūtīts, tev palika {n} XP. |
| Lapas apraksts meklētājiem | Grupas jauniešiem, kas programmē. Uztaisi projektu, dabū uzlīmi. | Grupas jauniešiem, kas programmē. Par projektiem dabū uzlīmes un balvas. |

Kļūdu ziņas ar diviem teikumiem ("Neizdevās. Pamēģini vēlreiz.") palika, jo `docs/DIZAINS.md` sadaļa "Teksti" tās prasa tieši tādā formā.

### Cikls 2 (no 23:51 līdz 00:06): punkts 2, ienākšana bez JSON kļūdām
- Supabase šobrīd ieslēgti: Discord un GitHub (arī e-pasts). Google izslēgts, poga rāda "drīz". Pārbaudīts ar `GET /auth/v1/settings` un ar `/auth/v1/authorize`: Discord un GitHub atbild 302 uz nodrošinātāju, Google atbild 400 JSON.
- Pogas pēc Supabase iestatījumiem (`lib/auth/providers.ts`, kešs 60 s). Serveris pārbauda vēlreiz `signInWith`.
- Kļūdu lapa `/ienakt/kluda` ar 7 iemesliem un pogu "Ienākt vēlreiz". Callback `?error=`, bez koda un ar nederīgu kodu ved uz to. `proxy.ts` pārsūta `/?code=` un `/?error=` uz callback (Supabase Site URL rezerves ceļš).
- Migrācija v7 `handle_new_user`: Discord bez `#0`, Google tikai pirmais vārds, e-pasta daļa vairs netiek ņemta segvārdam. Palaista Supabase. OAuth lietotāju vēl nav (41 e-pasta konts), tāpēc vecus segvārdus nevajag pārdēvēt.
- `drosibas-audits`: 0 kritisku un augstu. Izlaboti 4: Discord vārda uzvārds, e-pasta segvārds, žurnāla garums, `redirectTo` produkcijā no `NEXT_PUBLIC_SITE_URL`. Ieteikums `search_path = ''` neizdevās: profiles trigeris, kas pievieno galvenajai grupai, to manto un neatrod `club_members`. Palika `search_path = public`.
- `db-test.sh` tagad krīt arī uz pārtrauktu transakciju. Pirms tam tukšs `search_path` lauza 8 testus, bet kopsavilkums rādīja 0 kļūdu.
- `tekstu-redaktors` pārrakstīja 9 tekstus, `dizaina-qa` atrada 5 sīkumus, 4 izlaboti (atzīme 8 px stūri, uzlīme "kafija" "404" vietā, testa saite 44 px, gaišā režīma ekrānuzņēmumi). Kontrasts vismaz 5,88:1.
- `e2e/flow.spec.ts` krita 00:03: dienas uzdevums datubāzē mainās UTC pusnaktī, tests rēķināja Rīgas datumu. Tests tagad meklē atbildi pēc parādītā jautājuma. Pati kļūda (lietotājs no 00:00 līdz 02:00 redz vakardienas uzdevumu) pierakstīta BACKLOG K sadaļā.
- Pārbaudes: `npm run build` bez kļūdām, `npm run test:e2e` 3 no 3, `npm run db:test` 0 kļūdu (testi no 43 līdz 50 jauni).
- Dokumentācija: `IZMAINAS.md` 3. nodaļa, attēli no 6 līdz 10.
- Nav pārbaudīts: Supabase redirect saraksts. Management API vajag CLI atslēgu no macOS Keychain, un Keychain prasīja apstiprinājumu ekrānā.

### Cikls 3 (no 00:06 līdz 00:27): kļūdu un drošības cikls (BACKLOG K)
- Dienas uzdevums mainās Rīgas pusnaktī. Migrācija v8: `vaibo_date`, `vaibo_today`, politika `read_quests`. `complete_quest` atsaka nākotnes uzdevumu un vecs uzdevums vairs nenomet sēriju. Pārbaudīts Supabase 00:12: `current_date` 07.12., `vaibo_today()` 08.12., redzams 08.12. uzdevums.
- `npm run db:attack` (`scripts/rls-attack.ts`, `scripts/attack/`): 159 mēģinājumi ar parasta lietotāja atslēgu un bez konta. Pirmajā palaišanā 7 caurumi: lasāms `answer_hash`, `rpc_register` privātas grupas pasākumam, tēmas `score` un `author_id`, `clubs.discord_role_id`, `club_members.user_id`. Migrācija v9 ar kolonnu tiesībām, visi 159 atteikti.
- `drosibas-audits` atrada sērijas uzlīmju krāšanu ar veciem uzdevumiem: `rpc_complete_quest` tagad pieņem tikai šodienas uzdevumu.
- Atrastas 3 vecas kļūdas: "Izveidot grupu" krita uz RLS (insert ar RETURNING), `is_plus` nebija izpildāms (Vaibo+ vāki nestrādāja), logs `Sheet` galvenē ar `backdrop-filter` atvērās virs ekrāna. Visas 3 izlabotas.
- CSP un 5 drošības galvenes (`lib/security-headers.ts`). 0 CSP pārkāpumu izstrādē un produkcijas būvē. `script-src` paliek ar `'unsafe-inline'`, nonce ir nākamais solis.
- `npm audit` 0 ievainojamību. Atslēgu meklēšana failos un visā git vēsturē 0 atradumu.
- `dizaina-qa` 3 defekti logā "Šodienas uzdevums" (lauka kontrasts 1,19:1, viens vārds otrajā rindā, rokturis datorā), visi izlaboti. `tekstu-redaktors` pārrakstīja 1 jaunu kļūdas tekstu.
- Pārbaudes: `npm run build` bez kļūdām, `npm run test:e2e` 6 no 6, `npm run db:test` 0 kļūdu (testi 51 līdz 54 jauni), `npm run db:attack` 159 no 159.
- Dokumentācija: `docs/dokumentacijai/drosiba.md` (jauns), `IZMAINAS.md` 4. nodaļa, attēli 11 un 12.
- Lēmums: Vaibo+ statuss ir publisks (`plus_until` lasāms visiem), tāpēc `is_plus` drīkst saukt jebkurš lietotājs.
- Nekas neizdevās. Adrianam nekas jauns nav jādara.

### Cikls 4 (no 00:27 līdz 01:07): punkts 3, emoji
- Emoji izvēlne logā no apakšas: meklēšana latviski un angliski, 9 kategorijas, 24 nesen lietotās (pārlūka `localStorage`). 1811 emoji no `emojibase-data` 18.0.0, līdz Unicode 13.1, bez ādas toņiem. Dati ielādējas tikai pēc pirmās atvēršanas (apmēram 51 KB saspiesti).
- `:uguns` vai `:fire` atver līdz 8 ieteikumiem, pabeigts `:fire:` uzreiz kļūst par 🔥. Strādā čatā, foruma atbildē un jaunā tēmā. 209 emoji ir latviski vārdi (`lib/emoji/lv.ts`).
- Emoji reakcijas: čatā blakus uzlīmēm un reāllaikā, 3 ātrās reakcijas virs ziņas, foruma tēmai un katrai atbildei. Viesis redz skaitus. Ziņa ar 1 līdz 6 emoji ir lielāka.
- Migrācijas v10 (tabula `emoji_reactions`, viens mērķis, 20 dažādas emoji, skats viesiem) un v11 pēc `drosibas-audits` (katalogs `emoji_catalog`, žurnāls `emoji_reaction_log` ātrumam ar noņemtajām reakcijām, pārbaudes pēc RLS). Abas uzliktas Supabase.
- Demo: 629 emoji reakcijas (308 ziņām, 131 tēmām, 190 atbildēm), visas no grupas biedriem.
- Veca kļūda atrasta un izlabota: ienācis lietotājs foruma sarakstā redzēja "Te vēl klusums", jo PostgREST atbildēja PGRST201 (`posts` un `profiles` saista `author_id` un `votes`). Tagad `profiles!posts_author_id_fkey`.
- Čata lauks iztīrās uzreiz pēc Enter. Agrāk teksts, ko uzrakstīja, kamēr ziņa gāja, pazuda.
- `Sheet` velk tikai aiz roktura un virsraksta, lai telefonā var ritināt saturu. Logi grupā ir grupas krāsā (`BodyAccent`).
- `dizaina-qa` 9 defekti, visi izlaboti. `tekstu-redaktors` 24 teksti. `drosibas-audits` 0 kritisku, 1 augsts un 1 vidējs izlaboti ar v11, 3 no 4 zemajiem izlaboti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 5 no 5 (jauns), `npm run test:e2e` 7 no 7 divas reizes pēc kārtas, `npm run db:test` 0 kļūdu (testi 55 līdz 71), `npm run db:attack` 182 no 182.
- Neizdevās: viena e2e palaišana krita foruma solī, kamēr fona aģents uzlika v11. Nākamās 3 palaišanas izgāja.
- Lēmums: emoji līdz Unicode 13.1, jo 14. versijas emoji ekrānuzņēmumos attēlojās salauztas. Jaunas emoji pievienošanai jāpalaiž `scripts/emoji-build.ts` un `scripts/emoji-catalog-sql.ts` un jāuztaisa migrācija katalogam.
- Lēmums: emoji īskodi ir angliski (kā Discord un GitHub), latviskie vārdi ir papildus.
- Dokumentācija: `IZMAINAS.md` 5. nodaļa, attēli no 13 līdz 20, `drosiba.md` sadaļa "Cikls 4".
- Adrianam nekas jauns nav jādara.

### Cikls 5 (no 01:06 līdz 01:35): punkts 4, GIF
- GIF izvēlne logā no apakšas: meklēšana, 5 kategorijas (Populārie, Smieklīgie, Kods, Kaķi, Reakcijas), "Rādīt vēl". Čatā "Sūtīt GIF" sūta uzreiz, forumā "Pievienot GIF" pievieno atbildei vai jaunai tēmai. Atbildi var sūtīt tikai ar GIF. GIF ir visiem, ne tikai Vaibo+.
- `/api/gif` (tikai ienākušiem, 40 meklējumi minūtē, kešs 10 min) sauc GIPHY ar `rating=pg`. Atslēga paliek serverī. Datubāzē tikai GIPHY ID, adresi būvē `lib/gif.ts`, CSP atļauj tikai `media.giphy.com`.
- Migrācijas v12 (tabula `giphy_gifs`, `gif_id` ziņām, atbildēm un tēmām ar ārējo atslēgu, `messages_has_content`, `comments_has_content`, skati ar `gif_id`) un v12b (kolonnu tiesības pēc `drosibas-audits`). Abas uzliktas Supabase.
- Demo: 18 īsti GIF 9 demo čatos (`npm run demo:gifs`, arī `demo:seed` beigās).
- `ChatView.tsx` sadalīts: `Composer.tsx` un `StickerGrid.tsx` (bija 585 rindas, tagad 447).
- `dizaina-qa` 7 defekti, 6 izlaboti (lapas nobīde 254 px foruma tēmā, 5 pogas zem 44 px). `tekstu-redaktors` 4 teksti. `drosibas-audits` 0 kritisku, 0 augstu, 4 zemi izlaboti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 11 no 11, `npm run test:e2e` 8 no 8, `npm run db:test` 0 kļūdu (testi 72 līdz 77), `npm run db:attack` 186 no 186.
- Neizdevās: pirmā e2e palaišana krita `drosiba.spec.ts` uz CSP, jo jau palaists `next dev` turēja veco galveni. `next.config.ts` galvenes nolasa tikai startā. Pēc dev servera restarta 8 no 8.
- Lēmums: GIPHY ID pārbauda serveris un ieraksta `giphy_gifs`, ziņām ir ārējā atslēga. Tā R vērtējuma GIF neiekļūst arī ar tiešu PostgREST pieprasījumu.
- Lēmums: e2e GIPHY makets ir pārlūkā (`page.route`) un testa GIF iepriekš ierakstīti `giphy_gifs`, tāpēc serveris testā GIPHY nesauc.
- Atstāts: kanāla nosaukums 1440 px galvenē saīsinās līdz "ča…", kad blakus ir garš uzdevuma nosaukums (nav GIF kods). Ātruma ierobežojums ir katras instances atmiņā.
- Dokumentācija: `IZMAINAS.md` 6. nodaļa, attēli no 21 līdz 26, `drosiba.md` sadaļa "Cikls 5".

### Cikls 6 (no 01:32 līdz 01:44, pabeigts ciklā 7): kļūdu un drošības cikls (BACKLOG K)
- Cikls 6 beidzās pēc 11 minūtēm ar nepabeigtiem fona aģentiem. Darbu (migrācija v13, ļauni ievaddati, lomu gājiens) cikla 7 sākumā pabeidza atsevišķs aģents un tas ir atsevišķā commit `1733445`.
- Migrācija v13: `vaibo_text_ok` un `vaibo_https_url_ok` CHECK noteikumi 8 tabulās, šaurākas kolonnu tiesības, pasākumus veido tikai administrators savā vārdā. Uzlikta Supabase, sausā palaišana atrada 0 rindu, kas pārkāptu jaunos noteikumus.
- Atrasts un izlabots: globālais administrators privātā grupā redzēja "Saturu redz tikai biedri." (`getClub`). Avatārs, kas nav `https`, vairs nebloķē konta izveidi. Forma un datubāze tagad skaita garumu vienādi (`lib/text-input.ts`).
- `db-apply` pieņem `--only <fails>`, lai var uzlikt vienu migrāciju.
- Pārbaudes: `db:test` 95 testi 0 kļūdu, `db:attack` 257 no 257, `e2e/lomas.spec.ts` 5 no 5.

### Cikls 7 (no 01:44 līdz 02:24): punkts 5, faili un kods
- Faili čatā, foruma atbildē un jaunā tēmā: saspraude, vilkšana, ielīmēšana no starpliktuves. Līdz 10 MB, 8 tipi (attēli, PDF, ZIP, JSON, teksts ar 31 koda paplašinājumu). Attēlu pārlūks pārkodē caur `canvas` bez EXIF. Serveris tipu nosaka pēc baitiem un atsaka attēlus ar metadatiem.
- Supabase Storage privāts spainis `attachments`, parakstītas saites uz 6 stundām. Migrācijas v14 (core un rls) uzliktas Supabase pēc v13 (secība svarīga: v13 pārraksta `comments` tiesības).
- Koda bloki: ielīmēts kods kļūst par ```valoda bloku, ziņā izcelts ar `highlight.js` (13 valodas, ielādējas tikai, kad vajag) un pogu "Kopēt".
- Demo: 16 faili (9 koda faili, 7 attēli, uzzīmēti ar kodu) un 9 ziņas ar koda blokiem 9 čatos (`npm run demo:files`, arī `demo:seed` beigās).
- `drosibas-audits`: 0 kritisku, 2 augsti (izlaboti: izdzēstas ziņas atjaunošana ar `deleted_at = null`, kas bija jau pirms failiem; diennakts limits 60 faili un 200 MB), 4 vidēji (3 izlaboti). `dizaina-qa` 7 defekti, 6 izlaboti (attēls tika apgriezts 390 px kolonnā, poga "Noņemt failu" saplūda ar kartīti, ikonu svars, gaišā koda fona krāsa, atkāpe, poga "Atcelt atbildi" 28 px). `tekstu-redaktors` 16 teksti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 33 no 33, `npm run test:e2e` 14 no 14, `npm run db:test` 100 testi 0 kļūdu (96 līdz 100 jauni), `npm run db:attack` 273 no 273.
- Neizdevās pirmajā reizē: `main.py` Storage atteica, jo supabase-js sūta faila paša tipu (`text/x-python`), ne `contentType`. Tagad augšupielādē Blob ar atļauto tipu.
- Lēmums: viens fails vienai ziņai, tēmai vai atbildei. Vaibo+ 50 MB vēl nav (punkts 7).
- Lēmums: ziņa, kurā bija tikai fails, pēc faila rindas dzēšanas kļūst par izdzēstu ziņu. Atbilde saka "Fails izdzēsts.".
- Nākamais solis: Storage objekti paliek pēc ziņas, grupas vai konta dzēšanas un nepievienoti melnraksti paliek. Vajag periodisku tīrīšanu ar servisa atslēgu (Vercel Cron vai GitHub Actions).
- Dokumentācija: `IZMAINAS.md` 7. un 8. nodaļa, attēli no 27 līdz 32, `drosiba.md` sadaļa "Cikls 7".
- Adrianam nekas jauns nav jādara.

### Cikli 8 līdz 16 (no 02:23 līdz 03:48): nekas
- Visi 9 cikli beidzās pēc 0 minūtēm: "You've hit your 5-hour limit", limits atjaunojās 03:40. Cikls 8 paspēja uzrakstīt `lib/avatar/rules.ts` un migrāciju v15, tās paņēma cikls 17.

### Cikls 17 (no 03:48 līdz 04:16): punkts 6, profila bilde
- Profilā avatārs ir poga ar kameras zīmi. Uz tā var ievilkt bildi vai uzklikšķināt. Logs "Profila bilde": ievilkšana vai faila izvēle (JPG, PNG, WebP, GIF līdz 15 MB), savas uzlīmes kā avatārs, "Noņemt bildi".
- Apgriešana: kvadrāta logs 272 px ar apļa masku, vilkšana ar peli un pirkstu, slīdnis, pogas, ritenītis, bultiņas un + un -. Saglabā 512 x 512 WebP (vai JPEG), pārzīmēts caur `canvas`, tāpēc bez EXIF.
- `POST /api/avatar`: `Origin`, ienācis lietotājs, līdz 2 MB arī bez `Content-Length`, tips pēc baitiem, atļauto bloku saraksts, kvadrāts no 64 līdz 1024 px, 10 bildes 10 minūtēs. Ieraksta ar servisa atslēgu un izdzēš veco bildi.
- Migrācijas v15 (core un rls) uzliktas Supabase 03:52. Spainis `avatars` publisks, lietotājiem rakstīšanas politiku nav.
- Bilde uzreiz visur: `lib/avatar/store.ts` un `BroadcastChannel`. `Avatar` ar `userId` čatā, biedru sarakstā, forumā un profilā.
- Demo: 20 demo lietotāji ar uzlīmju avatāriem (8 dažādas uzlīmes), `npm run demo:avatars`, arī `demo:seed` beigās.
- `drosibas-audits` 0 kritisku, 0 augstu, 3 vidēji (visi izlaboti: metadatu atļauto bloku saraksts, kešs 1 h, ne 1 gads), 3 zemi (2 izlaboti). `tekstu-redaktors` 14 teksti. `dizaina-qa` 9 defekti, 8 izlaboti.
- Atrasta un izlabota kļūda paša kodā: React izstrādes režīmā efekta tīrīšana aizvēra `ImageBitmap` pirms saglabāšanas ("The image source is detached"). Tagad bilde tiek atvērta no faila vēlreiz saglabājot.
- `db:attack` tests par spaiņa `attachments` sarakstu krita pēc demo failiem: publisko grupu mapes redzēt drīkst. Tests pārrakstīts, lai pārbauda, ka privātās grupas mape nav redzama.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 41 no 41, `npm run test:e2e` 15 no 15, `npm run db:test` 102 testi 0 kļūdu, `npm run db:attack` 284 no 284.
- Neizdevās: gaišā režīma ekrānuzņēmumi nav uzņemti. Citas cilvēka bildes maiņu redz pēc lapas atvēršanas, ne uzreiz (Realtime uz `profiles` nav ieslēgts, tas sūtītu arī XP izmaiņas).
- Lēmums: maršruts, ne servera darbība, jo servera darbībām Next.js ķermeņa limits ir 1 MB.
- Lēmums: profila bildes spainis ir publisks (bilde redzama visur, arī viesim forumā), privātās grupas faili paliek privātā spainī.
- Dokumentācija: `IZMAINAS.md` 9. nodaļa, attēli no 33 līdz 38, `drosiba.md` sadaļa "Cikls 17".
- Adrianam nekas jauns nav jādara.

### Cikls 18 (no 04:15 līdz 04:35): kļūdu un drošības cikls (BACKLOG K)
- Storage tīrīšana: migrācija v16 (`attachments_gc_candidates`, `attachments_gc_delete`, `storage_gc_orphans`, tikai `service_role`), uzlikta Supabase. `npm run storage:gc` rāda skaitus, `-- --apply` dzēš. `.github/workflows/storage-gc.yml` katru nakti 02:45 UTC, izslēgta līdz `STORAGE_GC_ENABLED`.
- Ko dzēš: nepievienotus failus pēc 24 h, izdzēstu ziņu failus pēc 30 dienām (ja nav atvērta ziņojuma), objektus bez rindas un profila bildes, kas nav nevienā profilā.
- `/api/so`: 20 meklējumi minūtē vienam lietotājam un 8 s taimauts.
- `npm audit` 0, atslēgu meklēšana failos un 20 commit vēsturē 0, callback nepieņem `redirect`, visi 5 servera `fetch` uz fiksētām adresēm.
- `drosibas-audits` 0 kritisku, 0 augstu, 3 vidēji (visi izlaboti), 3 zemi (2 izlaboti). `tekstu-redaktors`: jaunais teksts atbilst noteikumiem.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 46 no 46, `npm run test:e2e` 15 no 15, `npm run db:test` 104 testi 0 kļūdu, `npm run db:attack` 291 no 291.
- Neizdevās pirmajā reizē: tests 103 ielika ziņu ar `deleted_at`, bet ievietošanas trigeris to nomet uz null. Tests tagad liek dzēšanas laiku ar `update`.
- Lēmums: v16 bija uzlikta Supabase pirms audita labojumiem. Abas `schema_migrations` rindas izdzēstas un faili uzlikti vēlreiz (abi ir `create or replace`).
- Lēmums: tīrīšana nedzēš ātrāk par 24 h, jo augšupielādes limits skaita objektus diennaktī.
- Ekrānuzņēmumu nav: saskarne nemainījās.
- Dokumentācija: `IZMAINAS.md` 10. nodaļa, `drosiba.md` sadaļa "Cikls 18".

### Cikls 19 (no 04:32 līdz 04:55): punkts 7, Vaibo+ lapa
- `/vaibo-plus` ir gara lapa: sadaļu josla (Sākums, Jaunumi, Labākais, Plāns, Salīdzini) ar pasvītru, kas seko ritināšanai, ievads ar "Ieslēgt" un "Uzdāvināt", 8 lielas kartītes, plāns, tabula, noslēgums un lipīga josla.
- 9 priekšskatījumi, ko var pataustīt: profila kartīte, holo uzlīme, kustīgs avatārs, vārda krāsa, vāka fons, pasākums 24 h agrāk, izlozes biļetes, faila izmērs, spēļu vietas.
- Robežas un tabula ir vienā failā `lib/plus/perks.ts` ar 5 vienībtestiem.
- Lēmums: kustīgs avatārs, faili līdz 50 MB un 10 spēļu vietas kodā vēl nestrādā. Lapā tie ir ar zīmi "Drīz", tabulā arī. Tos jāuztaisa punktos 12 (spēles) un vēlāk (avatārs, 50 MB spainī `attachments` vajag migrāciju).
- Lēmums: gada plāns ir 12 mēnešu dāvanas kods par 24,99 €, ko pircējs paņem pats. Jauna Stripe cena nav vajadzīga, `rpc_redeem_gift` pircējam to atļauj.
- `dizaina-qa` 8 defekti, visi izlaboti (stikla joslas nomainītas pret necaurspīdīgām, josla parādās pēc ievada pogām, kontrasts, "Drīz" vienā rindā). `tekstu-redaktors` 12 teksti 7 failos. Datubāze un piekļuve nemainījās, `drosibas-audits` un `db:test` nevajag.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 51 no 51, `npm run test:e2e` 17 no 17.
- Neizdevās: gaišā režīma ekrānuzņēmumi. Lapa ignorē pārlūka `prefers-color-scheme`, tēma nāk no lietotnes iestatījuma.
- Dokumentācija: `IZMAINAS.md` 11. nodaļa, attēli no 39 līdz 45. Ekrānuzņēmumi visām sadaļām `docs/screens/vaibo-plus/`.
- Adrianam nekas jauns nav jādara.

### Cikls 20 (no 04:50 līdz 05:19): punkts 8, grupu josla kā Discord
- Joslā grupas velk ar peli. Svītra rāda vietu "pirms" vai "pēc", rāmis rāda "iekšā". Grupa uz grupas izveido atvērtu mapi "Jaunā mape" pirmās grupas krāsā. Mapi atver un aizver ar klikšķi, aizvērta rāda līdz 4 krāsu laukumiem.
- Tastatūra: Alt un bultiņa uz grupas pārceļ to par vienu vietu, ekrāna lasītājs pasaka jauno vietu. Labais klikšķis, Shift+F10 vai poga "Kārtot grupas" (redzama ar Tab) atver logu "Grupu secība joslā": nosaukums, 5 krāsas, augšup, lejup, likt mapē, izņemt, izjaukt.
- Telefonā sarakstā "Grupas un kanāli" ir tā pati secība, mapes atveras un aizveras, apakšā "Kārtot grupas".
- Migrācijas v17 (tabula `rail_layouts`, CHECK `vaibo_rail_layout_ok`, `rpc_save_rail_layout`) un v17b (pēc audita: `pg_temp`, palīgfunkciju tiesības) uzliktas Supabase.
- `Sheet` tagad paņem fokusu, tur Tab logā un atdod fokusu pogai. Tas attiecas uz visiem logiem.
- `drosibas-audits` 0 kritisku, augstu un vidēju, 6 zemi, visi izlaboti. `tekstu-redaktors` 12 teksti 4 failos. `dizaina-qa` 14 defekti, visi izlaboti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 64 no 64, `npm run test:e2e` 18 no 18, `npm run db:test` 0 kļūdu (testi 105 līdz 109), `npm run db:attack` 301 no 301.
- Neizdevās pirmajā reizē: e2e 7. solis nometa grupu uz citas grupas vidus, un tas pareizi izveidoja jaunu mapi. Tests tagad nomet uz augšmalas.
- Lēmums: telefonā pirksts joslu ritina, tāpēc vilkšana ir tikai pelei un pildspalvai. Telefonā kārto logā.
- Lēmums: secība glabājas vienā jsonb rindā lietotājam, ne rindā katrai grupai. Viena saglabāšana ir viens `upsert`, un mapes nevajag atsevišķu tabulu.
- Lēmums: `docs/DB_V2.md` saka, ka `schema.sql` un `rls.sql` nemaina, tāpēc v17 ir tikai migrācijās.
- Dokumentācija: `IZMAINAS.md` 12. nodaļa, attēli no 46 līdz 53, `drosiba.md` sadaļa "Cikls 20". Ekrānuzņēmumi `docs/screens/grupu-josla/`.
- Adrianam nekas jauns nav jādara.

### Cikls 21 (no 05:18 līdz 06:40): kļūdu un drošības cikls (BACKLOG K)
- Paņemts tas, kas atstāts visilgāk: lomu gājiens kapteinim un administratoram ar darbībām (6. cikls) un mīkstā dzēšana tēmām un atbildēm (18. cikls).
- Migrācija v18: `deleted_at` un `deleted_by` tēmām un atbildēm, tiešs `DELETE` noņemts, `rpc_delete_post`, `rpc_delete_comment`, `rpc_moderate_report`. Izdzēsto neredz biedri un viesi, administrators redz ziņojumiem. Fails paliek 30 dienas, ar atvērtu ziņojumu ilgāk.
- Foruma tēmā poga "Dzēst" autoram, kapteinim savā grupā un globālajam administratoram, ar apstiprinājumu. `/admin` ziņojumam "Dzēst ziņu", "Dzēst tēmu" vai "Dzēst atbildi" ar apstiprinājumu un "Noraidīt ziņojumu".
- `drosibas-audits` 0 kritisku, 1 augsts, 1 vidējs, 3 zemi. Augstais izlabots ar v18b: izdzēstas čata ziņas teksts bija lasāms ar REST un Realtime (pirms labojuma `db:attack` "BODY VISIBLE"). Tagad teksts pāriet uz `moderation_archive` (lasa tikai globālais administrators). v18c: arhīva rinda dzēšas kopā ar ziņu. Pārējie 4 atstāti `drosiba.md`.
- Atrasta un izlabota kļūda paša izmaiņās: `comments.deleted_by` padarīja `profiles(...)` divdomīgu, un forumā apmēram 10 minūtes nerādījās atbildes. Izlabots ar `profiles!comments_author_id_fkey`.
- `lomas.spec.ts` papildināts: čata pogas emoji, GIF un fails tikai biedram, "Dzēst tēmu" tikai kapteinim un administratoram, profila bildes poga tikai īpašniekam, "Kārtot grupas" tikai ienākušam. Jauns `e2e/moderesana.spec.ts`.
- `tekstu-redaktors` 8 teksti. `dizaina-qa` 8 defekti, 5 izlaboti (pogas "Dzēst" un "Ziņot" telefonā 44 px, apstiprinājums `/admin`, pogas variants `dangerSoft`, logu virsraksti `font-display`).
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 64 no 64, `npm run test:e2e` 22 no 22, `npm run db:test` 121 tests 0 kļūdu, `npm run db:attack` 340 no 340, `npm audit` 0, atslēgas 2 jaunos commit 0.
- Neizdevās pirmajā reizē: e2e tīrīšana un `db:attack` darbojās vienlaikus, un uzbrukuma fiksācijas maksājuma rinda palika. Izdzēsta ar to pašu metodi kā fiksācijas tīrīšanā. React izstrādes kļūda `performance.measure` viesim `/admin` 404 lapā: tests to ignorē tikai 404 lapām.
- Lēmums: arhīvs tikai čata ziņām. Tēmas un atbildes paliek savās tabulās, jo RLS tās jau slēpj, bet ziņas jāredz kā vietturis "ziņa izdzēsta".
- Lēmums: v18b trigeris ņem lietotāju no `request.jwt.claim.sub`, jo lokālajā testu datubāzē `auth.uid()` nav.
- Dokumentācija: `IZMAINAS.md` 13. nodaļa, attēli no 54 līdz 57, `drosiba.md` sadaļa "Cikls 21".
- Adrianam nekas jauns nav jādara.

### Cikls 22 (no 06:46 līdz 07:30): punkts 9, meklēšana un draugi
- Cmd+K vai Ctrl+K, lupa grupu joslā un "Meklēt" telefona joslā atver meklēšanu: cilvēki, grupas, tēmas, pasākumi, katram līdz 5. Viesis meklē tikai publisko saturu, cilvēkus neredz.
- Profilā "Pievienot draugu", "Atsaukt", "Pieņemt", "Noraidīt", "Noņemt no draugiem" (ar apstiprinājumu), "Bloķēt" (ar apstiprinājumu) un profila draugu saraksts. Lapa `/draugi`: draugi ar tiešsaistes punktu (Realtime kanāls `presence:online`), pieprasījumi, bloķētie.
- Migrācija v19: `friendships`, `user_blocks`, 5 `rpc_*`, trigeris pret draudzību ar bloķētu. Migrācija v19b pēc audita: palīgfunkcija shēmā `private`, `friend_request_log` limitam 20 stundā un 24 h noteikumam, bloķētajam klusa atbilde. Abas uzliktas Supabase.
- Demo: `npm run demo:friends`, 80 draudzības un 2 pieprasījumi, katram no 40 demo lietotājiem vismaz 4 draugi.
- `drosibas-audits` 0 kritisku, 3 augsti, 1 vidējs, 4 zemi. Augstie, vidējais un 2 zemie izlaboti, 2 zemie `drosiba.md`. `tekstu-redaktors` 3 teksti. `dizaina-qa` 8 defekti, 7 izlaboti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 64 no 64, `npm run db:test` 136 testi 0 kļūdu, `npm run db:attack` 360 no 360, `npm run test:e2e` 28 testi: pilnā palaišanā 26, pēc atkārtojuma `flow.spec.ts`, `draugi.spec.ts` un `lomas.spec.ts` zaļi.
- Neizdevās pirmajā reizē: pilnajā e2e krita `flow.spec.ts` un `lomas.spec.ts`, jo v19b aģents tajā pašā laikā palaida otru Playwright ar kopīgu `test-results` un tīrīšanu. DB tests 129 vecināja `friendships`, bet v19b limits skaita žurnālu: tests papildināts ar žurnāla vecināšanu. `lomas.spec.ts` administratoram atrada 5 px horizontālu ritjoslu foruma tēmā 390 px (atbildes rindā "Dzēst" un "Ziņot" blakus garam segvārdam): segvārds tagad saīsinās.
- Lēmums: "Uzaicināt draugu" grupā un pasākumā pārcelts uz jaunu punktu 9c, jo cikls beidzās 07:39. Spēles meklēšanā nav, jo spēļu vēl nav.
- Lēmums: draugu sarakstu redz visi ienākušie, izņemot bloķētos. Ierobežojumu "tikai draugiem" izlems punktā 9b ar privātuma iestatījumiem.
- Dokumentācija: `IZMAINAS.md` 14. nodaļa, attēli 58 līdz 63, `drosiba.md` sadaļa "Cikls 22". Ekrānuzņēmumi `docs/screens/draugi/`.
- Adrianam nekas jauns nav jādara.

### Cikls 23 (no 07:21 līdz 07:31): punkts 14, izstrādes indikators
- `next.config.ts`: `devIndicators: false`. Next.js "N" poga izstrādes režīmā vairs neaizsedz telefona apakšējo joslu.
- Stikla efekts navigācijai jau bija: `MobileBar.tsx` un `GlassNav.tsx` ar `bg-glass` un `backdrop-blur-xl`. Nav mainīts.
- Lēmums: punkts 9a (privātās ziņas) netika sākts, jo līdz 07:39 bija 18 minūtes. Ņemts pirmais punkts, kas tajās ietilpst. 9a paliek nākamais.
- Pārbaudes: `npm run build` bez kļūdām, `npm run test:e2e` 28 no 28 (7,3 min). Datubāze nav mainīta, `db:test` nevajag. Jauni teksti nav, `tekstu-redaktors` nevajag.
- Ekrānuzņēmumi netika uzņemti: indikators ir tikai `npm run dev`, produkcijas lapas nav mainītas.
- Dokumentācija: `IZMAINAS.md` 15. nodaļa.
- Nekas neizdevās. Adrianam nekas jauns nav jādara.

### Cikls 24 (no 07:30 līdz 07:39): kļūdu un drošības cikls (K)
- Lēmums: līdz beigām bija 9 minūtes, tāpēc tikai ātrās pārbaudes bez koda izmaiņām. Lomu gājiens un `e2e` (7 min) neietilpa.
- `npm audit` 0, atslēgas git vēsturē 0, repozitorijā tikai `.env.example`, CSP un drošības galvenes `lib/security-headers.ts` vietā.
- Kods nav mainīts, tāpēc `build`, `test:e2e`, `db:test` un ekrānuzņēmumi nav vajadzīgi.
- Dokumentācija: `drosiba.md` sadaļa "Cikls 24".
- Nekas neizdevās. Adrianam nekas jauns nav jādara. Nākamais punkts: 9a (privātās ziņas).

### Vakara būve 08.12. no 18:01 līdz 22:01
Darbs pēc `docs/NAKTS_CIKLS.md`. Cikli numurēti no jauna. Pirms būves Adrians pievienoja BACKLOG sadaļu A2, maskota failus `public/vaibins/` un `docs/GOOGLE_SETUP.md`. Tie ir commitoti kopā ar šo ciklu atsevišķā commit.

#### Cikls 1 (no 18:01 līdz 18:22): punkts 23, projekti līdz 3 dienā
- Cēlonis: `ShipForm.tsx` pēc pirmā projekta atstāja `done = true`. Atverot logu vēlreiz, formas vietā bija "Iesniegts." bez laukiem. Datubāze otro projektu neaizliedza. Tagad katra atvēršana sāk ar tukšu formu, un pēc iesniegšanas ir poga "Iesniegt vēl vienu".
- Migrācija v20: trigeris `ships_guard_insert` (3 iesniegumi Rīgas dienā, P0001 ar norādi `ship_daily_limit`, konsultatīvā slēdzene), unikāls indekss `ships_user_repo_unique` (bez lielajiem burtiem un `.git`), `rpc_ships_left_today`. Migrācija v20b pēc audita: svešs `user_id` 42501 pirms skaitīšanas, `pg_temp` search_path, teksts bez dzimtes. Abas uzliktas Supabase.
- Forma rāda "Šodien vēl vari iesniegt 2 no 3.". Pēc trešā logs saucas "Šodien vairs nevar iesniegt". Kļūdas pasaka iemeslu: dublikāts, limits, nav grupas biedrs.
- `drosibas-audits` 0 kritisku, 0 augstu, 1 vidējs, 4 zemi. Vidējais un 3 zemie izlaboti ar v20b, 1 zems `drosiba.md`. `tekstu-redaktors` 2 teksti. `dizaina-qa` 9 defekti, 8 izlaboti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 66 no 66, `npm run db:test` 141 tests 0 kļūdu, `npm run db:attack` 367 no 367, `npm run test:e2e` 29 no 29 (8,4 min).
- Neizdevās pirmajā reizē: DB tests 138 gaidīja 23505 adresei ar beigu slīpsvītru, bet CHECK `ships_repo_url_github` to atsaka ar 23514 jau agrāk. Tests tagad pārbauda `.git` galotni.
- Lēmums: skaitās visi šodienas iesniegumi, arī noraidītie, citādi noraidītu projektu varētu sūtīt bezgalīgi. Demo rindas neskaitās.
- Lēmums: limita stāvoklī forma netiek rādīta vispār, tikai teksts un "Aizvērt" (`dizaina-qa`).
- Neizdevās: gaišā režīma ekrānuzņēmumi. Tēma nāk no lietotnes iestatījuma, ne no pārlūka (tāpat kā cikls 19).
- Dokumentācija: `IZMAINAS.md` 16. nodaļa, attēli 64 līdz 69, `drosiba.md` sadaļa "Vakara būve 08.12., cikls 1". Ekrānuzņēmumi `docs/screens/projekti/`.
- Adrianam nekas jauns nav jādara. Projekts "Animals" no 07:04 ir vietā un gaida apstiprinājumu.

#### Cikls 2 (no 18:23): punkts 33, maskots Vaibiņš
- Vietas: `sveiks` ienākšanā un sveiciena joslā pirmās 7 dienas grupā, `mirklis` onboarding uzlīmes solī un pie paša apstiprināta projekta, `muzika` 4 tukšajos stāvokļos (forums, pasākumi, projekti, biļetes) un ielādē ar šūpošanos, `ups` 404, ienākšanas kļūdā un kļūdu lapās, `pamats` sākumlapas beigās un kā ikona `app/icon.svg`.
- Jaunas lapas: `app/not-found.tsx`, `app/error.tsx`, `app/(app)/error.tsx` un ielāde 4 lapām (`components/ui/AppLoading.tsx`). Līdz šim 404 un kļūdām bija Next.js noklusējuma lapa.
- Neizdevās pirmajā reizē: `loading.tsx` visai lietotnei. Atbilde sākās ar 200 pirms `notFound()`, un 2 e2e testi (viesis `/admin`, dzēsta tēma) 404 vietā dabūja 200. Ielāde tagad ir tikai lapām bez `notFound()`.
- Neizdevās pirmajā reizē: e2e tīrīšana sadūrās ar vienlaicīgu `db:attack` (testa lietotājam uz brīdi bija maksājums). Testi un uzbrukumi nedrīkst iet vienlaikus.
- Migrācija v21: 6 Vaibiņa uzlīmes, ko nopelna par 1, 2, 4, 6, 8 un 10 citām uzlīmēm. Uzlikta Supabase, esošajiem 42 lietotājiem piešķirtas 164 uzlīmes.
- Lēmums: Vaibiņa uzlīmes nāk par citu uzlīmju krāšanu, jo BACKLOG nepasaka, kā tās nopelna. Viens trigeris, nav jāmaina 6 esošās piešķiršanas funkcijas.
- Lēmums: čata tukšajā stāvoklī maskota nav, jo tur jau ir sveiciena josla (vienā skatā viens maskots).
- Lēmums: sveiciens rādās tikai pirmās 7 dienas pēc iestāšanās, citādi visi esošie biedri to redzētu katrā grupā.
- Nav izdarīts: `kapuce` darbnīcā un Compilo, jo tās vēl nav (punkti 11 un 31). Uzlīmju albuma lapas nav (punkts 17), Vaibiņa uzlīmes redz profilā.
- `app/favicon.ico` atstāts. Pārlūki ar SVG atbalstu cilnē rāda Vaibiņu.
- `drosibas-audits` 0 kritisku, 0 augstu, 0 vidēju, 2 zemi (1 izlabots, 1 `drosiba.md`). `tekstu-redaktors` 4 teksti. `dizaina-qa` 8 obligāti defekti un 4 gaumes jautājumi, visi izlaboti, trešajā kārtā 0.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 70 no 70, `npm run db:test` testi 142 līdz 147 0 kļūdu, `npm run db:attack` 369 no 369, `npm run test:e2e` 34 no 34 (8,9 min).
- Dokumentācija: `IZMAINAS.md` 17. nodaļa, attēli 70 līdz 89 (arī gaišais režīms), `drosiba.md` sadaļa "Vakara būve 08.12., cikls 2". Ekrānuzņēmumi `docs/screens/maskots/`.
- Adrianam nekas jauns nav jādara. Nākamais punkts pēc Adriana piezīmes 18:29: 13 (klase un Classroom imports), K cikli izlaisti, kamēr 13 nav pabeigts.

#### Cikls 3 (no 18:50 līdz 19:43): punkts 13, klase un Classroom imports
- Lēmums: cikls 3 dalās ar 3, bet Adriana piezīme 18:29 saka K ciklus izlaist, kamēr 13 nav pabeigts. Tāpēc šis cikls ir punkts 13. Punkts 13 tagad ir pabeigts, un nākamie K cikli notiek kā parasti.
- Klase: veids "Klase" jaunas grupas formā, vienmēr privāta, kanāls "uzdevumi", administratori ir skolotāji (līdz 5) ar nozīmīti biedru joslā.
- Uzdevumi: skolotājs veido, labo un dzēš (nosaukums, apraksts, termiņš Rīgas laikā, saite, fails). Skolēns redz 4 statusus, iesniedz tekstu, saiti un failu vai atzīmē "Izdarīts", var atsaukt līdz vērtējumam. Skolotājs redz katru skolēnu un ieraksta vērtējumu un komentāru.
- Atgādinājumi: tabula `notifications`, funkcija `vaibo_send_assignment_reminders`, `pg_cron` darbs `vaibo-assignment-reminders` ik pēc 10 minūtēm (Supabase ieslēgts). Josla "Tuvojas termiņš" kanāla augšā. Zvaniņš būs punktā 10.
- Classroom: `lib/classroom/` (tvērumi, API klients, tokenu glabāšana un atjaunošana, sinhronizācija), piesaiste ar `linkIdentity`, kursa izvēle, "Sinhronizēt", "Atsaistīt" ar Google atsaukšanu, `npm run classroom:sync` un GitHub Action reizi stundā. Testi ar maketa atbildēm (`CLASSROOM_MOCK=1` tikai Playwright dev serverim).
- Migrācijas v22 un v22b uzliktas Supabase. Demo: `npm run demo:class`, klase "Programmēšana 2. kurss" ar 10 biedriem, 6 uzdevumiem un 11 iesniegumiem.
- `drosibas-audits` 0 kritisku, 1 augsts, 3 vidēji, 4 zemi. Augstais (privāta saruna ar nepilngadīgo bez "Ziņot"), 2 vidēji un 1 zems izlaboti, pārējie `drosiba.md`. `tekstu-redaktors` 13 teksti. `dizaina-qa` 9 obligāti defekti un 5 gaumes jautājumi, obligātie visi izlaboti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 92 no 92, `npm run db:test` 170 testi 0 kļūdu, `npm run db:attack` 399 no 399, `npm run test:e2e` 44 no 44 (9,4 min).
- Neizdevās pirmajā reizē: forma "Klase" nesūtīja lauku `visibility` (paslēptais lauks bija paslēptajā izvēlē). Classroom maketa uzdevums "Kalkulators ar funkcijām" sakrita ar testa atlasītāju, tagad kartīti meklē pēc precīza virsraksta.
- Lēmums: Classroom tvērumi ir `classroom.coursework.*`, jo `courseWork.list` nepieņem `classroom.student-submissions.*` (pārbaudīts Google dokumentācijā). Termiņš bez laika ir 23:59 Rīgas laikā.
- Lēmums: atgādinājuma teksts ir "Termiņš tuvāko 24 stundu laikā" un "Termiņš tuvāko 2 stundu laikā". Josla par vienu uzdevumu rāda tikai 2 h atgādinājumu.
- Lēmums: 07:22 palaistais `next dev` portā 3000 tika apturēts, jo e2e vajag dev serveri ar Classroom maketu. Pēc testiem `npm run dev` palaists no jauna.
- Nav izdarīts: iesniegt darbnīcas projektu (punkts 11), skolēna paša Classroom imports, Google tokenu šifrēšana (nākamais K cikls).
- Dokumentācija: `IZMAINAS.md` 18. nodaļa, attēli 90 līdz 99, `drosiba.md` sadaļa "Vakara būve 08.12., cikls 3", `GOOGLE_SETUP.md` sadaļa "Stāvoklis 08.12. 19:30". Ekrānuzņēmumi `docs/screens/klase/`.
- Adrianam jāizdara: Google tvērumi un "Allow manual linking" (sarakstā zemāk). Nākamais punkts: 24 (`/help`).

### Nakts 3: 13.12. no 00:30 līdz 08:30
Darbs pēc `docs/NAKTS_CIKLS.md`. Cikli numurēti no jauna.

#### Cikls 1 (no 00:30 līdz 01:05): punkts 24, `/help` un komandas
- Darba kokā bija nepabeigts punkta 24 kods no 08.12. vakara (Composer, `lib/chat/commands.ts`, `HelpSheet`, `lib/code/inline.ts`, `e2e/komandas.spec.ts`). Tas pārbaudīts, salabots un pabeigts.
- "/" izvēlne ar 7 komandām (`/help`, `/so`, `/kods`, `/gif`, `/emoji`, `/fails`, `/uzlime`), bultiņas, Enter, Tab un Esc. Komanda netiek nosūtīta kā ziņa.
- `/help` un `/palīgs` panelis "Komandas un noformējums", ko redz tikai pats. Poga "?" padoma rindas galā un pie foruma atbildes.
- Poga "Kods" ieliek koda bloku. Neaizvērtā blokā Enter ieliek rindu, Ctrl+Enter vai Cmd+Enter sūta.
- Noformējums rindā ziņās, tēmās un atbildēs: kods, treknraksts, saites, @pieminēšana (`lib/code/inline.ts`).
- `drosibas-audits` 0 kritisku, 0 augstu, 1 vidējs, 4 zemi. Vidējais (kubiska parsēšana, 20 000 zīmes 22 s) un 2 zemie izlaboti. Atstāts brīdinājums pirms ārējas saites (jāliek kopā ar 9a) un `)` saites beigās. `tekstu-redaktors` 2 teksti. `dizaina-qa` 3 obligāti un 4 gaumes defekti, visi izlaboti.
- Atrasta un izlabota kļūda visiem logiem: `Sheet` ar `tabIndex=-1` saņēma globālo fokusa kontūru 3 px un 6 px stūri. `app/globals.css` tagad izslēdz `[tabindex="-1"]`.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 106 no 106, `npm run test:e2e` 45 no 45 (9,5 min). Datubāze nav mainīta, `db:test` nevajag.
- Neizdevās pirmajā reizē: `komandas.spec.ts` meklēja "/so" precīzi (panelī ir "/so jautājums"), virsrakstu "Noformējums" bez `exact` un gaidīja 0 ziņu "/help", bet kanālā ir veca ziņa "/help" no 08.12. Tests tagad salīdzina skaitu pirms un pēc.
- Lēmums: telefonā poga "Kods" un padoma rinda ar "?" nav redzama (vietas trūkums 390 px), tur strādā `/kods` un `/help`.
- Lēmums: Adriana vietturis "Raksti / lai redzētu komandas" 390 px platumā neietilpst. Tukšs lauks to rāda vienā rindā un nogriež beigas. Tekstu nemainīju, jo to noteica Adrians.
- Lēmums: komandas strādā tikai čatā. Forumā "?" atver to pašu paneli ar piezīmi "Komandas strādā tikai čatā.".
- Dokumentācija: `IZMAINAS.md` 19. nodaļa, attēli 100 līdz 105, `drosiba.md` sadaļa "Nakts 3, cikls 1". Skripts `scripts/docs/command-screens.ts`.
- Adrianam nekas jauns nav jādara. Nākamais punkts: 25 (profila kartīte).

#### Cikls 2 (no 01:01 līdz 01:35): punkts 25, profila kartīte trīs soļos
- Klikšķis uz vārda vai bildes čatā, biedru sarakstā un foruma tēmā atver 320 px kartīti pie klikšķa vietas. Telefonā tā iebrauc no apakšas. Esc un klikšķis ārpusē aizver. Cmd, Ctrl un vidējā poga atver `/u/[segvārds]`, jo vārds paliek saite.
- Kartītē: bilde, vārds, tiešsaistē vai nav, loma šajā grupā, Vaibo+, administrators, līmenis, apraksts, 4 retākās uzlīmes, "Vaibo kopš", "Pievienot draugu", "Rakstīt (drīz)", "Ziņot", "Atvērt profilu".
- Bilde kartītē atver logu līdz 720 px: vāks, apraksts, uzlīmes, projekti, spēles (tukšs), draugi. Drauga vārds atver viņa logu.
- Labošana pilnā ekrānā `/profils`: bilde, apraksts, vāka krāsa, vāka redaktors, priekšskatījums mainās rakstot, slēdzis "Dators / Telefons" (390 px rāmis, tikai no 1024 px). Vecā `ProfileEdit` izdzēsta.
- Atrasta un izlabota kļūda: `xp_total` ir tikai `service_role`, profila lapa saņēma 42501 un rādīja 1. līmeni visiem. Migrācija v23 `rpc_xp_total` uzlikta Supabase, DB tests 171.
- Atrasta un izlabota hidratācijas kļūda: Node un Chrome mēnesi raksta atšķirīgi ("2026. g. novembris"). `joinedLabel` raksta mēnesi pats.
- `drosibas-audits` 0 kritisku, 0 augstu, 2 vidēji, 3 zemi. Vidējie izlaboti ("Ziņot" kartītē, limits 60 minūtē). Zemie `drosiba.md`, viens no tiem iepriekšējs: `profiles.discord_id` lasāms jebkuram ienākušam, jālabo nākamajā K ciklā (cikls 3). `tekstu-redaktors` 7 teksti, poga "Pieņemt" profilā tagad "Pieņemt draugu". `dizaina-qa` 7 obligāti, 6 izlaboti, 1 (slēdzis telefonā) atrisināts, paslēpjot slēdzi zem 1024 px.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 115 no 115, `npm run db:test` 171 tests 0 kļūdu, `npm run db:attack` 399 no 399, `npm run test:e2e` 47 no 47 (10,1 min).
- Neizdevās pirmajā reizē: `prettier` bez konfigurācijas pārformatēja 5 failus uz 80 zīmēm, faili atjaunoti un izmaiņas ieliktas no jauna. Galvenās grupas forums ir tukšs, tests lieto `vtdt-web`. Telefona ekrānuzņēmumi bija uzņemti ielādes laikā. DB tests 171 sākumā krita, jo segvārdā nedrīkst būt "ā".
- Lēmums: kartīte forumā ir tikai tēmas lapā. Foruma sarakstā autora vārds ir tēmas saites iekšā, saite saitē nav atļauta.
- Lēmums: "Rakstīt (drīz)" ir pelēka poga, jo punkts prasa pogu, bet privāto ziņu vēl nav (9a). Statuss ir klātbūtne, jo statusa teksta ar emoji vēl nav (9b).
- Dokumentācija: `IZMAINAS.md` 20. nodaļa, attēli 106 līdz 114 (arī gaišais režīms), `drosiba.md` sadaļa "Nakts 3, cikls 2". Ekrānuzņēmumi `docs/screens/profila-kartite/`.
- Adrianam nekas jauns nav jādara. Nākamais: cikls 3 ir K (sākt ar `profiles` kolonnu tiesībām), pēc tam punkts 26.

#### Cikls 3 (no 01:33): kļūdu un drošības cikls (BACKLOG K)
- Migrācija v24: `profiles` lasāmas tikai 11 publiskās kolonnas. `discord_id`, `is_minor`, `last_quest_date`, `onboarded_at`, `theme` redz tikai pats caur `rpc_me()`. v24b: arī `interests`. Abas uzliktas Supabase. `getMe` un `landingPath` lieto `rpc_me`.
- Google Classroom tokeni šifrēti (`lib/classroom/seal.ts`, AES-256-GCM, AAD lauks un lietotāja ID). Atslēga `CLASSROOM_TOKEN_KEY` ģenerēta ar `openssl rand` un ierakstīta tikai `.env.local`. Maiņai `CLASSROOM_TOKEN_KEY_OLD`. Tabulā bija 0 rindu.
- GitHub Actions 3 failos piespraustas pēc SHA (checkout v4.4.0, setup-node v4.4.0, upload-artifact v4.6.2).
- `drosibas-audits` 0 kritisku, 0 augstu, 3 vidēji, 7 zemi. Visi vidējie un 4 zemie izlaboti, 3 zemie `drosiba.md`.
- Pārbaudes: `npm audit` 0, atslēgas git vēsturē 0, `npm run lint` 0, `npm run build` bez kļūdām, `npm run test:unit` 126 no 126, `npm run db:test` 172 testi 0 kļūdu, `npm run db:attack` 407 no 407, `npm run test:e2e` 47 no 47 divreiz (pirms un pēc audita labojumiem, 10,7 un 10,4 min).
- Neizdevās pirmajā reizē: `rpc_me` kā `language sql` lokālajā datubāzē nevarēja izveidot, jo tur nav shēmas `auth`. Tagad `plpgsql` kā v23. Testa 172 gaidītā secība bija nepareiza pēc jaunās rindas `a_interests`.
- Lēmums: `xp` un `streak` paliek publiskas, jo profila lapa tās rāda. `is_demo` paliek, jo to lasa administrēšanas lapa. `plus_until` paliek līdz 9b.
- Lēmums: `docs/.Rhistory` (tukšs, neizsekots) atstāts, tas nav būves fails.
- Lēmums: dev serveris portā 3000 apturēts, jo e2e vajag serveri ar Classroom maketu. Pēc testiem `npm run dev` palaists no jauna.
- Kods ekrānos nav mainīts, ekrānuzņēmumi un `dizaina-qa` nav vajadzīgi. Jaunu saskarnes tekstu nav, `tekstu-redaktors` nav vajadzīgs.
- Dokumentācija: `IZMAINAS.md` 21. nodaļa, `drosiba.md` sadaļa "Nakts 3 (13.12.), cikls 3".
- Adrianam jāizdara: `CLASSROOM_TOKEN_KEY` (tā pati vērtība kā `.env.local`) Vercel un GitHub secrets (sarakstā zemāk). Nākamais punkts: 26 (ziņas izvēlne).

#### Cikls 4 (no 02:05): punkts 26, ziņas izvēlne
- Poga ar trim punktiem katrai ziņai čatā un tēmai un atbildei forumā: atbildēt, pārsūtīt, kopēt tekstu, kopēt saiti, saglabāt sev, atzīmēt vairākas, ziņot, savai ziņai labot un dzēst, administratoram piespraust un noņemt. Datorā saraksts pie pogas (bultiņas, Esc), telefonā logs no apakšas.
- Pārsūtīšana: jauna ziņa ar `forwarded_from`, saturs nāk no oriģināla caur RLS. Privātas grupas ziņa paliek grupā (trigeris un logs). Foruma ierakstu pārsūta kā saiti. Atzīmēšana līdz 10 ziņām, "Kopēt" un "Pārsūtīt" kopā.
- Lapa `/saglabatas` un poga "Saglabātās" kreisajā joslā. Josla "Piespraustās" virs čata, līdz 50 kanālā. Saite `?z=<id>` aizritina līdz ziņai un iezīmē.
- Migrācijas v25, v25b, v25c, v25d uzliktas Supabase. Atrastas un izlabotas 4 kļūdas, no tām 3 jau iepriekš: grupas administrators varēja pārrakstīt svešu ziņu un tēmu tekstu; `moderation_archive.deleted_by` Supabase bija tukšs (`request.jwt.claim.sub`); telefonā ziņas darbību josla nekad neatvērās (`hidden` un `flex` kopā).
- `drosibas-audits` 0 kritisku, 1 augsta, 3 vidējas, 4 zemas. Augstā, vidējās un 2 zemās izlabotas, 2 zemās `drosiba.md`. `tekstu-redaktors` 6 teksti. `dizaina-qa` 9 obligāti, visi izlaboti, 4 no 5 gaumes labojumiem izdarīti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 131 no 131, `npm run db:test` 177 testi 0 kļūdu, `npm run db:attack` 421 no 421, `e2e/zinas-izvelne.spec.ts` izturēts. Pilns `npm run test:e2e` 48 no 48 (10,5 min). `moderesana.spec.ts` un `lomas.spec.ts` tagad dzēš caur izvēlni "Tēmas darbības", jo atsevišķo pogu "Dzēst tēmu" vairs nav.
- Neizdevās pirmajā reizē: v25 trigeris lasīja `request.jwt.claim.sub`, Supabase tas tukšs (`db:attack` tests krita). Pēc labojuma trigerim nebija `security definer`, un katrs ziņas labojums Supabase krita ar 42501 (atrada e2e). Lokālie testi to nevar redzēt, jo testu vidē lomām ir execute uz visām funkcijām. Uz to pašu kanālu pārsūtītās ziņas parādījās tikai pēc Realtime; tagad tās pievieno uzreiz.
- Lēmums: pārsūtīta ziņa saturu nekopē. Izdzēsts vai labots oriģināls mainās arī pārsūtījumos, un katrs labojums saglabā iepriekšējo tekstu arhīvā administratoriem.
- Lēmums: foruma izvēlnē nav "Atzīmēt vairākas" un "Piespraust visiem". Forums punktā 29 pāriet uz galveno grupu, kur moderē tikai globālie administratori.
- Lēmums: piespraušanas ekrānuzņēmumi (119, 120) ir testa grupā "e2e grupa Spēļu vakars", jo demo grupās ekrānu lietotājs nav administrators, un testa grupas tīrīšana iet pēc nosaukuma `e2e-grupa-`.
- Dokumentācija: `IZMAINAS.md` 22. nodaļa, attēli 115 līdz 124, `drosiba.md` sadaļa "Nakts 3 (13.12.), cikls 4". Skripts `scripts/docs/menu-screens.ts`.
- Adrianam nekas jauns nav jādara. Nākamais: punkts 27 (failu priekšskatījums).

#### Cikls 5 (no 03:29 līdz 04:05): punkts 27, failu skatītājs
- Klikšķis uz pielikuma čatā, forumā un uzdevumos atver skatītāju virs lapas (`Sheet` izmērs `xl`). Attēls ar tuvināšanu līdz 400%, PDF ar `pdfjs-dist` 6.5.438 uz canvas (līdz 30 lapām), Markdown ar `react-markdown` un `remark-gfm`, kods ar izcelšanu un "Kopēt", video un audio. Pogas "Atvērt jaunā cilnē" un "Lejupielādēt".
- Jauni tipi MP4, WebM, MP3, OGG, WAV līdz 10 MB: atpazīšana pēc baitiem, migrācija v26 (CHECK un Storage spainis) uzlikta Supabase. Fails ar atrašanās vietas datiem tiek atteikts (`lib/files/media-meta.ts`).
- Parakstītā saite tagad ir skatīšanai visiem failiem, lejupielādes saiti būvē `downloadUrl`. CSP papildināts ar `media-src`.
- Atrasta un izlabota iepriekšēja kļūda visos koda blokos: `highlight.js` iekrāsoja `in` vārdā `mēģinājumi`. `unwrapInsideWords` noņem iekrāsojumu vārda iekšpusē.
- `drosibas-audits` 0 kritisku, 1 augsts, 1 vidējs, 4 zemi. Augstais (koordinātas video un audio) un 3 zemie izlaboti. Vidējais (saite 6 h) un 1 zemais (Supabase bez `nosniff`) aprakstīti `drosiba.md`. `tekstu-redaktors` 3 teksti. `dizaina-qa` 5 obligāti, visi izlaboti, 3 no 5 gaumes ieteikumiem izdarīti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 141 no 141, `npm run db:test` 178 testi 0 kļūdu, `npm run db:attack` 421 no 421, `e2e/failu-skatitajs.spec.ts` izturēts. Pilns `npm run test:e2e` 48 no 49 (11,6 min): `emoji.spec.ts` krita 2 reizes (reakcija pēc pārlādes nebija vietā), pēc tam izturēja 3 reizes no 3, arī uz iepriekšējā commit. Tas ir laika atkarīgs tests, nākamajā K ciklā jāskatās, vai reakcija tiek saglabāta pirms pārlādes.
- Neizdevās pirmajā reizē: e2e atvēra demo `README.md`, jo jaunā ziņa vēl nebija sarakstā. Tests tagad gaida, līdz pogu skaits pieaug par 1. PDF skatītājam vispirms bija paredzēts iframe, bet CSP `frame-src 'none'` un headless Chromium bez PDF spraudņa, tāpēc pdf.js.
- Lēmums: ZIP skatītājs neatver, tikai lejupielāde. Demo video un audio failu nav. PDF ekrānuzņēmumam ekrānu lietotājs augšupielādē `python-cikli.pdf`, tīrīšana to izdzēš.
- Dokumentācija: `IZMAINAS.md` 23. nodaļa, attēli 125 līdz 136 (arī gaišais režīms), `drosiba.md` sadaļa "Nakts 3 (13.12.), cikls 5". Skripts `scripts/docs/viewer-screens.ts`.
- Adrianam nekas jauns nav jādara. Nākamais: cikls 6 ir K (sākt ar `emoji.spec.ts` un saišu derīguma laiku), pēc tam punkts 28.

#### Cikls 6 un 7 (no 04:08 līdz 05:02): K cikls un punkts 28, projekta kods
- Cikls 6 (K) beidzās bez commit. Cikls 7 to pārbaudīja, izlaboja un komitēja (`d99359e`), tad izdarīja punktu 28.
- K: faila saite 15 minūtes ar pārparakstīšanu atvērtā čatā, minūtes limits saglabāšanai (30) un piespraušanai (60) ar v27 un v27b (abas uzliktas Supabase), `e2e/launi-ievaddati.spec.ts` punktiem 24 līdz 27, emoji tests gaida `aria-busy`. Izlabota kļūda: ziņas izvēlne aizvērās uzreiz, jo fokuss ritināja čatu (`preventScroll`).
- Punkts 28: lapa `/projekts/[id]`, cilnes "Par projektu" un "Kods". Koks, izcelts kods ar rindu numuriem un `#L13` saitēm, README kā noformēts teksts, "Atvērt GitHub". Kešs 10 minūtes (`unstable_cache` apgrieztam kokam), 40 atvērumi minūtē, līdz 5000 rindām un 300 KB. Kartītē "Kods" tagad ved uz Vaibo lapu, "Atvērt GitHub" uz repozitoriju.
- `drosibas-audits` K izmaiņām: 0 kritisku, 0 augstu, 1 vidējs (atstāts, `drosiba.md`), 3 zemi (1 izlabots ar v27b). Punktam 28: 0 kritisku, 0 augstu, 2 vidēji (izlaboti), 5 zemi (`drosiba.md`). `tekstu-redaktors` 33 teksti, 1 mainīts. `dizaina-qa` 7 obligāti, visi izlaboti, arī koka bultiņa aizvērtai mapei.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 151 no 151, `npm run db:test` 181 tests 0 kļūdu, `npm run db:attack` 425 no 425, pilns `npm run test:e2e` 50 no 50 (pirms punkta 28), `projekta-kods.spec.ts`, `projekti.spec.ts` un `maskots.spec.ts` izturēti.
- Neizdevās pirmajā reizē: `launi-ievaddati.spec.ts` gaidīja, ka viesis lasa grupas čatu, bet kopš 07.12. čats ir tikai biedriem. Tests tagad pārbauda to. Dev serveris no 03:36 palika dzīvs bez `GITHUB_MOCK`, un Playwright to izmantoja. Serveris apturēts.
- Lēmums: projekta lapa ir `/projekts/[id]`, jo projektam grupa nav obligāta (`club_id` var būt tukšs).
- Lēmums: kods tiek izcelts serverī un rindas iezīmē CSS `:target`, tāpēc cilnei "Kods" pārlūkā JavaScript nav vajadzīgs.
- Dokumentācija: `IZMAINAS.md` 24. un 25. nodaļa, attēli 137 līdz 142, `drosiba.md` sadaļas "cikls 6 un 7" un "cikls 7".
- Adrianam: demo projektiem ir izdomātas GitHub adreses, tāpēc cilne "Kods" tiem rāda "nav atrasts". Ja gribi dzīvu piemēru, ieliec demo projektam īstu publisku repozitoriju. Nav obligāti: `GITHUB_API_TOKEN` (fine-grained, bez piekļuves repozitorijiem) `.env.local` un Vercel paceļ GitHub limitu no 60 līdz 5000 stundā.
- Nākamais: cikls 8, punkts 29 (viens galvenais forums).

#### Cikls 8 (no 05:02 līdz 05:50): punkts 29, viens galvenais forums
- Forums tagad ir tikai galvenajā grupā (`/g/vaibo/forums`). Migrācija v28 pārcēla 60 tēmas ar savas grupas birku un izdzēsa 8 grupu foruma kanālus. Jaunai grupai foruma kanāla nav, toties ir grupas birka.
- Vecās adreses: `/g/<grupa>/forums` ved uz `/g/vaibo/forums?grupa=<birka>`, `/g/<grupa>/forums/<id>` uz to pašu tēmu. Grupas kanālu sarakstā "forums" ved uz galveno forumu ar grupas birku.
- Plūsma ar balsīm un atbilžu skaitu, kārtošana "Jaunākās", "Populārākās", "Neatbildētās", vairāku birku filtrs adresē (tēmai jābūt visām), labajā pusē 5 mēneša populārākās tēmas un grupu birkas. "Forums" kreisajā joslā un telefona apakšējā joslā (tagad 6 vietas), saite ar `prefetch`.
- Jaunas tēmas formā līdz 3 savu grupu birkām un piezīme, ka tēma būs publiska, arī ar privātas grupas birku. Grupas administrators labajā joslā veido jaunu birku (līdz 3 grupai).
- Migrācijas v28 un v28b uzliktas Supabase. `db-sargs` pārrakstīja 40 vecos DB testus un uzbrukumu fikstūras galvenajam forumam. Mainījās testu jēga: 110, 111, 113 (grupas administrators svešu tēmu vairs nedzēš, globālais dzēš), 63 un 64 (privāta tēma aizstāta ar čata ziņu un izdzēstu tēmu), 112 un 173 (privātas tēmas pārbaudes izņemtas, tās sedz 99 un 173 ar privātām ziņām un failiem). Uzbrukumi no 425 uz 418: 16 privāto tēmu mēģinājumi izņemti, 13 foruma mēģinājumi pievienoti.
- E2e pārrakstīti: `moderesana.spec.ts` (kapteinis galvenajā forumā svešu tēmu un atbildi dzēst nevar, globālais administrators dzēš atbildi), `lomas.spec.ts` (vecā foruma adrese, galvenā foruma tēma), `emoji`, `gif`, `profila-kartite`, `launi-ievaddati` (demo tēmas galvenajā forumā).
- `drosibas-audits` 0 kritisku, 0 augstu, 2 vidēji, 5 zemi. 1 vidējs un 2 zemi izlaboti (v28b, Discord paziņojums), pārējie `drosiba.md`. `tekstu-redaktors` 8 teksti. `dizaina-qa` 9 obligāti: 8 izlaboti (44 px pieskārieni telefonā, kontrasts uz `bg-raised`, 8 px stūris, gaišie un tīri ekrānuzņēmumi, DIZAINS.md plūmes krāsa), 1 (ekrāni neatbilst kodam) atrisināts ar jaunu uzņemšanu.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 158 no 158, `npm run db:test` 0 kļūdu (191 tests), `npm run db:attack` 418 no 418, pilns `npm run test:e2e` 51 no 54 (14,8 min). 3 kritumi bija testa lietotāju tīrīšanā (`payments_user_id_fkey`), kamēr vienlaikus darbojās `db:attack`. Pēc tam šie 3 un `galvenais-forums.spec.ts` izturēja 14 no 14 ar dizaina labojumiem.
- Neizdevās pirmajā reizē: `lib/data/forum.ts` rediģējot nejauši izdzēsu `getTopic` (tsc to atrada, atjaunots no git). Jaunais tests atrada 2 pogas "Iekšā". `db:attack` pirmajā reizē 2 Storage dzēšanas mēģinājumi uzrādīja kļūdu, otrajā visi atteikti; iespējams, pārejoša Storage kļūda, nākamajā K ciklā pārbaudīt dzēšanu caur `storage.objects`.
- Lēmums: privāto demo grupu 11 tēmas ir publiskas galvenajā forumā (prasība "tēma vienmēr publiska", demo lietotāji izdomāti). Īsta privātas grupas tēma pārcelšanā tiktu paslēpta, tādu bija 0.
- Lēmums: vairākas birkas filtrā nozīmē "visas", lai filtrs sašaurina. Grupas birkas adresē ir `grupa`, tēmu birkas `birka`, lai tās nesajaucas.
- Lēmums: veco kārtošanu "Aktīvās" un "Balsis" aizstāj "Jaunākās" un "Populārākās". Vecā adrese `?sort=aktivas` atver jaunākās.
- Lēmums: tēmu ar pielikumu no privātas grupas pārcelšanas funkcija atsaka, jo Storage failu SQL nevar pārvietot. Tādu bija 0. Jauni pielikumi forumā iet galvenās grupas mapē.
- Dokumentācija: `IZMAINAS.md` 26. nodaļa, attēli 143 līdz 152 (arī gaišais režīms), `drosiba.md` sadaļa "cikls 8". Skripts `scripts/docs/forum-screens.ts`.
- Adrianam nekas jauns nav jādara. Nākamais: cikls 9 ir K (sākt ar Storage dzēšanas pārbaudi `db:attack` un birku dzēšanu), pēc tam punkts 30.

#### Cikls 9 (no 05:48 līdz 06:25): K cikls, birku dzēšana un Storage pārbaude
- Storage dzēšanas uzbrukumi (`cases-files.ts`, `cases-avatars.ts`) tagad pārbauda `storage.objects` caur pg ar kopīgo `storageDeleteBlocked`. Cikla 8 2 kļūmes bija viltus: pārejoša lejupielādes kļūda izskatījās pēc izdzēsta faila. Pievienoti 2 viesa mēģinājumi.
- Caurums: grupas birku nevarēja izdzēst. Migrācija v29 (uzlikta Supabase): `rpc_delete_club_tag`, drīkst grupas vai globālais administrators, pēdējā birka paliek, grupas rinda bloķēta pirms skaitīšanas. DB testi 192 un 193, 3 uzbrukumi.
- Kļūda no cikla 8: telefonā birku pārvaldības nebija (tikai labajā joslā `hidden lg:block`). Tagad tā ir zem plūsmas. "Pārvaldīt birkas" ar sarakstu, miskasti un apstiprinājuma logu. Globālais administrators redz visas grupas (līdz 50).
- `drosibas-audits` 0 kritisku, 0 augstu, 0 vidēju, 3 zemi: 1 izlabots (limits 50), 2 `drosiba.md`. `tekstu-redaktors` 13 teksti, 3 mainīti. `dizaina-qa` 2 obligāti (44 px virsraksts telefonā, vecs paziņojums pēc dzēšanas), abi izlaboti, gaišie ekrāni uzņemti, 2 no 3 gaumes ieteikumiem izdarīti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 158 no 158, `npm run db:test` 0 kļūdu (193 testi), `npm run db:attack` 423 no 423, pilns `npm run test:e2e` 56 no 56 (14,2 min), pēc dizaina labojumiem `birku-parvaldiba.spec.ts` 2 no 2.
- Neizdevās pirmajā reizē: `npx prettier --write` pārformatēja 6 failus uz 80 zīmju rindām (repozitorijā prettier konfigurācijas nav). Faili atjaunoti no git un labojumi ielikti no jauna. E2e tests atrada 2 pogas "Pārvaldīt birkas" (josla un telefona sadaļa), tagad tas meklē redzamajā. Otrs tests ar to pašu lietotāju vairs neredzēja ievadu, telefona soļi pārcelti pirmajā testā.
- Lēmums: pēdējo grupas birku dzēst nevar arī globālais administrators, jo grupas saite "forums" ved uz galveno forumu ar šo birku. Nepiedienīgu pēdējo birku aizstāj: izveido jaunu, tad dzēš veco.
- Lēmums: v29 rindas bloķēšana ir `for no key update`, kā `check_club_tag` un v27b.
- Dokumentācija: `IZMAINAS.md` 27. nodaļa, attēli 153 līdz 158 (arī gaišais režīms), `drosiba.md` sadaļa "cikls 9".
- Adrianam nekas jauns nav jādara. Nākamais: cikls 10, punkts 30 (lomu tabula un administratoru gājiens, arī birkas pārdēvēšana un "Ziņot").

#### Cikls 10 (no 06:18 līdz 07:00): punkts 30, lomas un grupas iestatījumi
- Jauna lapa `/g/<grupa>/iestatijumi`, saite "iestatījumi" kanālu sarakstā (arī telefona kanālu logā), redz tikai kapteinis, skolotājs un globālais administrators. Sadaļas: "Par grupu" (nosaukums, apraksts, krāsa, redzamība), pieteikumi, kapteiņi (līdz 5), "Izņemt" ar apstiprinājumu, ielūguma kods ar "Kopēt" un "Nomainīt kodu", grupas birku pārdēvēšana un dzēšana. `rpc_handle_join_request` un `rpc_set_club_admin` līdz šim lietotnē nebija izmantotas.
- "Ziņot" pie izvēlētās grupas birkas galvenajā forumā, `/admin` rāda "Grupas birka" ar saiti uz iestatījumiem.
- `docs/dokumentacijai/lomas.md`: tabula ar 23 darbībām 4 lomām, katrai rindai DB vai e2e tests.
- Migrācija v30 (uzlikta): `rpc_remove_club_member`, `rpc_rename_club_tag`, `rpc_rotate_club_invite`, `reports.target_type` `club_tag`, `leave_club` tikai sev (caurums: kapteinis varēja tieši izdzēst otra kapteiņa rindu), `clubs_main_public`, unikāli birku nosaukumi grupā.
- Migrācija v30b (uzlikta) pēc `drosibas-audits` augstā atraduma: kapteinis varēja noņemt lomu dibinātājam un tad viņu izņemt. Tagad citam kapteinim lomu noņem tikai dibinātājs vai globālais administrators (rpc un trigeris). Izņemot biedru no privātas grupas, ielūguma kods mainās pats. `pg_temp` divām vecām funkcijām.
- `drosibas-audits` 0 kritisku, 1 augsts (izlabots v30b), 2 vidēji (1 izlabots, 1 atstāts), 5 zemi (2 izlaboti). `tekstu-redaktors` 85 teksti, 8 mainīti. `dizaina-qa` 6 obligāti: 5 izlaboti (kontūra `ring-accent-ink` un ķeksis, pogas rindā ar jaunu variantu `onRaised`, 20 px stūris, 44 px saites, lauki `bg-bg`), 1 daļēji (gaišā režīma uzņēmumu nav). Koda pārskats 7 punkti: 5 izlaboti (telefona galvene ar kanāliem, kļūda logā, 200 biedru skaits, "Ziņot par birku #..." nosaukums, lieki vaicājumi galvenajai grupai).
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 158 no 158, `npm run db:test` 205 testi bez kļūdām, `npm run db:attack` 442 no 442, pilns `npm run test:e2e` 56 no 62, 6 kritumi tīrīšanā (`payments_user_id_fkey`), jo vienlaikus darbojās `db:attack`. Šie 6 faili atkārtoti 28 no 28.
- Lēmums: kanāli ir fiksēti (čats, pasākumi, projekti, uzdevumi), tāpēc kanālu pievienošanas iestatījumos nav. Piespraušana, ziņu noņemšana un pasākumi paliek kanālos, iestatījumos uz tiem ir saites.
- Lēmums: izņemts biedrs publiskā grupā var ienākt atkal. Aizlieguma sarakstu (`club_bans`) atstāju nākamajam K ciklam.
- Lēmums: ja grupas dibinātājs ir izdzēsts vai vairs nav kapteinis, citiem kapteiņiem lomu noņem tikai globālais administrators.
- Neizdevās pirmajā reizē: `lomas.spec.ts` un 5 citi krita tīrīšanā vienlaicīga `db:attack` dēļ (tas pats kā 8. ciklā).
- Dokumentācija: `IZMAINAS.md` 28. nodaļa, attēli 159 līdz 162, `lomas.md`.
- Adrianam nekas jauns nav jādara. Nākamais: cikls 11, punkts 31 (Vaibo Compilo). Cikls 12 ir K: `club_bans`, ielūguma koda rādīšana tikai kapteiņiem, `moderate_report` darbība birkai, gaišā režīma iestatījumu ekrāni.

#### Cikls 11 (no 06:58 līdz 07:45): punkts 31, Vaibo Compilo (daļēji)
- Jauna lapa `/compilo` ar pogu grupu joslā (plūmes krāsā) un rindu telefona grupu logā. Viesis palaiž kodu bez konta. Valodas: HTML ar dzīvu priekšskatījumu, JavaScript, Python, PHP. C un C++ ir sarakstā ar "drīz".
- Smilškaste: `/compilo-runner` ir iframe ar `sandbox="allow-scripts"` bez `allow-same-origin` un ar savu CSP (tīkls tikai uz `/compilo-vendor/`). Kods izpildās Web Worker iekšā, "Apturēt" un 10 s limits to pārtrauc ar `terminate()`. HTML priekšskatījumam CSP `default-src 'none'` dokumenta pirmajā rindā.
- Bibliotēkas pārbaudītas pirms būves: Pyodide 314.0.8 (MPL-2.0, 13 MB), `php-wasm` 0.2.0 ar PHP 8.4 (Apache-2.0 vai GPL-2.0, 12 MB), `@yowasp/clang` 22 (ISC, 104 MB). Clang ir par lielu, lai to liktu `public/` mapē Vercel izvietojumā, tāpēc C un C++ nāk nākamajā Compilo ciklā (ielāde no CDN ar CORS vai Piston ceļš).
- `scripts/compilo-vendor.ts` kopē 29 MB uz `public/compilo-vendor/` pirms `dev` un `build`. Mape ir `.gitignore` un `eslint` izņēmumos.
- Migrācija v31 (uzlikta, `db-sargs`): `compilo_snippets`, 200 lietotājam, autoru mainīt nevar, kopīgotos lasa jebkurš, `reports.target_type` `compilo_snippet`. 3 demo koda gabali.
- `drosibas-audits` 0 kritisku, 3 augsti, 2 vidēji, 3 zemi. Izlaboti: svešs HTML no saites vai čata pats netiek palaists (augsts), "Ziņot" kopīgotam kodam (vidējs), izvade krājas un ieliekas reizi 50 ms (vidējs), CSP `sandbox allow-scripts` arī tieši atvērtai lapai (zems). Atlikti 2 augsti: `while(true){}` HTML priekšskatījumā sasaldē cilni, un WebRTC apiet CSP. Abiem labojums ir priekšskatījums atsevišķā domēnā (skat. "Adrianam jāizdara"). Līdz tam svešu HTML palaiž tikai pēc klikšķa.
- `tekstu-redaktors` 74 teksti, 11 mainīti. `dizaina-qa` 1 obligāts (telefonā lapa neritinājās līdz "Ievade") un 4 sīki (16 px teksts laukos telefonā, 12 px pogu stūri, ikona `fill`, veci ekrāni), visi izlaboti, arī 2 gaumes ieteikumi (aktīvā valoda `bg-raised`, HTML piemērā "Spied pogu" vārda "pasaule" vietā).
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `lib/compilo/compilo.test.ts` 5 no 5, `npm run db:test` 214 testi bez kļūdām, `npm run db:attack` 456 no 456, `npm run test:unit` 163 no 163. Pilns `npm run test:e2e` 67 no 68 (16,3 min): krita `compilo.spec.ts` piemēru tests, jo HTML piemēra virsraksts tika mainīts testa laikā. Pēc labojumiem `compilo.spec.ts` 5 no 5, `compilo-saglabat.spec.ts` 2 no 2 (jauns tests: svešs HTML no saites netiek palaists bez klikšķa).
- Neizdevās pirmajā reizē: aizvietotājs `__VENDOR__` sakrita ar mainīgā nosaukumu smilškastes skriptā. Moduļa darbinieks no `blob:` tukšā izcelsmē Chrome neielādējas, tāpēc visi darbinieki ir klasiski un Pyodide un PHP nāk ar `import()`. PHP pārlūka būve prasa `document`, darbiniekā to aizstāj tukšs objekts. Iegultajā PHP nav `STDIN`, to pieliek pirmajā rindā, lai rindu numuri nemainās. React izstrādes režīmā čata nodošana tika nolasīta divreiz. Smilškaste ielādējās pirms React, tāpēc tagad ir "ping" un "ready".
- Lēmums: redaktors ir teksta lauks ar rindu numuriem. Monaco nāks ar darbnīcu (punkts 11).
- Lēmums: lauks "Ievade" sākumā satur "Vaibiņš", lai piemēri strādā uzreiz. Katra rinda ir viena atbilde `input()`, `prompt()` vai `fgets(STDIN)`.
- Lēmums: viesis kopīgotā kodā autora segvārdu neredz, jo `profiles` viesim nav lasāms.
- Nav: C un C++, "Atvērt darbnīcā" (darbnīcas vēl nav), "Dzēst" pogas saglabāto sarakstā (darbība `deleteSnippet` ir, saraksta lapas vēl nav). DB kļūdas tekstā "koda fragmenti", saskarnē "koda gabali", labot nākamajā migrācijā.
- Dokumentācija: `IZMAINAS.md` 29. nodaļa, attēli 163 līdz 172 (171 un 172 gaišajā režīmā), skripts `scripts/docs/compilo-screens.ts`.
- Nākamais: cikls 12 ir K (`club_bans`, ielūguma kods tikai kapteiņiem, `moderate_report` birkai un `compilo_snippet`). Cikls 13: punkts 31 C un C++.

#### Cikls 12 un 13 (no 07:47 līdz 08:20): K cikls, `club_bans` pabeigts
- 12. cikls uzrakstīja un uzlika Supabase migrāciju v32, DB testus 215 līdz 220, `cases-club-bans.ts` un `e2e/compilo-smilskaste.spec.ts`, bet beidzās bez commit un PROGRESS ieraksta. 13. cikls to pārbaudīja un pabeidza, C un C++ nesāka, jo līdz 08:30 palika 32 minūtes.
- Kapteinis, izņemot biedru, var atzīmēt "Neļaut ienākt atkal". Iestatījumos ir saraksts "Aizliegts ienākt" ar "Atļaut ienākt". Ielūguma kodu redz tikai kapteinis un globālais. `/admin` noņem ziņotu birku un Compilo kodu.
- Neizdevās pirmajā reizē: DB tests 209 gaidīja veco tekstu "koda fragmentiem", v32 to nomainīja uz "koda gabaliem". `grupas-iestatijumi.spec.ts` spieda vienu no 6 pogām "Iekšā" lapā `/atklat`, tagad kodu iesniedz ar Enter.
- `drosibas-audits` 0 kritisku, 0 augstu, 1 vidējs (aizliegt var tikai pašreizēju biedru), 4 zemi (kļūda "Grupa nav atrasta" pirms tiesību pārbaudes, lieks `for share` galvenajā grupā, administrators neredz nekopīgotu ziņoto kodu, nav ātruma limita izņemšanai). Visi atstāti nākamajam K ciklam.
- `tekstu-redaktors` 15 teksti: 2 saskarnes teksti izlaboti ("Aizliegts ienākt", "Viņa ziņas paliks. Privātās grupas..."). 9 datubāzes kļūdas saka "bloķēt" un "atbloķēt", saskarne saka "aizliegt ienākt": vajag migrāciju v32b, arī "kapteinis" klasē jābūt "skolotājs".
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run db:test` 220 testi bez kļūdām, `npm run db:attack` 477 no 477, e2e `grupas-iestatijumi` 6 no 6, `compilo` 5 no 5, `compilo-smilskaste` 3 no 3, `moderesana` 5 no 5. Pilns `test:e2e` netika palaists laika dēļ.
- Ekrānuzņēmums tikai 1440 px (no e2e testa), 390 px un `dizaina-qa` nav darīti laika dēļ.
- Dokumentācija: `IZMAINAS.md` 30. nodaļa, attēls 173.
- Nākamais: punkts 31 C un C++. Nākamais K cikls: v32b teksti, 5 audita piezīmes.
- Adrianam nekas jauns nav jādara.

#### Cikls 14 (08:11 līdz 08:20): punkts 31 C un C++, tikai izpēte
- Cikls sākās 08:11, līdz 08:30 palika 19 minūtes. C un C++ būvei ar `npm run build`, e2e un ekrānuzņēmumiem ar to nepietiek, tāpēc kods netika mainīts.
- Pārbaudīts CDN ceļš Clang ielādei (lēmums: `public/` mapē 104 MB nelikt). `@yowasp/clang` 22.0.0-git20695-13, ISC licence. Lielākie faili: `gen/llvm.core.wasm` 74,5 MB, `gen/llvm-resources.tar` 29,6 MB, `gen/bundle.js` 0,25 MB.
- jsDelivr un unpkg abi atdod `llvm.core.wasm` ar HTTP 200 un `access-control-allow-origin: *`. Tātad Web Worker var ielādēt kompilatoru no jsDelivr ar fiksētu versiju un turēt to Cache Storage.
- Nākamajam ciklam: Compilo CSP `connect-src` un `script-src` jāatļauj tikai `https://cdn.jsdelivr.net/npm/@yowasp/clang@<versija>/`, tikai kompilatora ielādes workerim. Lietotāja programma (WASI izpilde) paliek workerī bez tīkla. Ielādes joslai vajag 104 MB kopējo izmēru un gaitu.
- Šis ir C un C++ 2. cikls no 2 pēc BACKLOG noteikuma, bet būve vēl nav mēģināta, tāpēc Piston ceļš vēl netiek sākts. Lēmums: nākamais cikls mēģina pārlūka ceļu, Piston tikai pēc tā neveiksmes.
- Adrianam nekas jauns nav jādara.

#### Cikls 15 (08:22 līdz 08:24): K cikls, tikai ātrās pārbaudes
- Cikls sākās 08:22, līdz 08:30 palika 8 minūtes. Ar to nepietiek kodam ar `npm run build` un e2e, tāpēc kods netika mainīts.
- `npm audit` 0 ievainojamību. Atslēgu paraugi (`sk_test_`, `sk_live_`, `whsec_`, `ghp_`, JWT) visā git vēsturē 0. Repozitorijā no `.env*` ir tikai `.env.example`.
- `lib/security-headers.ts` dod 6 galvenes (CSP, HSTS, X-Frame-Options, X-Content-Type-Options, Referrer-Policy, Permissions-Policy), `next.config.ts` tās lieto.
- Compilo smilškaste un HTML priekšskatījums abi ir `sandbox="allow-scripts"` bez `allow-same-origin`.
- Nākamajam K ciklam: 9 datubāzes kļūdu teksti ("bloķēt" uz "aizliegt ienākt"), aizliegums cilvēkam, kas nav biedrs, lomu gājiens Compilo lapai.
- Adrianam nekas jauns nav jādara.

#### Nakts 4, cikls 1 (14:40 līdz 15:50): punkts 34, ātrums (daļēji)
- Mērīts produkcijas būvē (`npm run build`, `PORT=3100 npm start`). Jauni rīki: `npm run perf` (TTFB, HTML, FCP, LCP, JS), `scripts/lighthouse.sh` (390 un 1440 px, 3 reizes, mediāna), `VAIBO_PERF_LOG=1` žurnāls ar katru Supabase pieprasījumu.
- Cēlonis: Supabase atbildes no Frankfurtes nāk 100 līdz 200 ms, un lapas tās gaidīja 6 līdz 8 kārtās pēc kārtas. Datubāze ātra, lēnākais lasīšanas vaicājums zem 15 ms.
- Labots: `getClaims` (ES256) `/auth/v1/user` vietā proxy un lapās, `getClub` 2 kārtās, kanāli un biedri uzreiz pēc grupas id, uzdevums vienā vaicājumā, `createSignedUrls`, kešs uzlīmēm (5 min) un galvenajai grupai (1 h), `zod` ārā no pārlūka, Supabase pārlūka bibliotēka pēc lapas, kanāla saturs aiz `Suspense`, josla `NavProgress`, pēdējo 6 ziņu attēli `eager` un `fetchPriority`, `preconnect`, migrācija v33 ar 5 indeksiem (uzlikta Supabase).

| Lapa | TTFB bija, ms | TTFB tagad, ms | LCP bija, ms | LCP tagad, ms | JS bija, KB | JS tagad, KB |
|---|---|---|---|---|---|---|
| `/` | 1116 | 317 | 1564 | 332 | 341 | 242 |
| `/atklat` | 712 | 173 | 1052 | 480 | 431 | 401 |
| `/g/vaibo/forums` | 1129 | 448 | 1040 | 860 | 425 | 396 |
| `/g/vtdt-web/cats` | 1151 | 377 | 1456 | 1044 | 451 | 422 |
| `/g/vtdt-web/pasakumi` | 929 | 406 | 908 | 400 | 425 | 396 |
| `/g/vtdt-web/projekti` | 900 | 373 | 1068 | 672 | 425 | 396 |
| `/balvas` | 490 | 170 | 876 | 500 | 431 | 402 |
| `/vaibo-plus` | 882 | 411 | 1084 | 412 | 447 | 418 |
| `/compilo` | 755 | 240 | 780 | 316 | 438 | 409 |
| `/draugi` | 533 | 204 | 632 | 236 | 431 | 401 |
| `/mani-pasakumi` | 406 | 119 | 412 | 224 | 430 | 401 |
| `/u/css_cirka` | 845 | 570 | 996 | 520 | 438 | 409 |

- Lighthouse tagad 390 / 1440 px: `/` 95/100, `/atklat` 90/99, forums 86/97, čats 79/98, pasākumi 86/99, balvas 83/99, Vaibo+ 87/99, Compilo 90/100. Pirms: čats 56/97, `/` 94/100. Lighthouse simulācija starp palaidieniem svārstās līdz 8 punktiem, tāpēc mediāna no 3.
- Neizdevās: telefonā čats 79 (LCP ir demo attēls oriģinālajā izmērā no Supabase krātuves) un balvas 83 (teksts parādās pēc `loading.tsx` ar Vaibiņu). Čata LCP 1044 ms. Nākamajam ciklam: attēlu sīktēli augšupielādē (Supabase attēlu pārveide prasa Pro), `loading.tsx` noņemt ātrajām lapām (balvas 170 ms TTFB), tad mērīt vēlreiz.
- Lēmums: `loading.tsx` kanāliem nelieto, jo tas aptver arī tēmas lapu, un neesoša tēma deva 200, ne 404 (`moderesana.spec.ts`). Kanāla saturs ir aiz `Suspense` lapā.
- Lēmums: `getClaims` nozīmē, ka izrakstīta vai dzēsta lietotāja JWT strādā līdz derīguma beigām (1 h). RLS ceļos tā bija arī agrāk. Servisa atslēgas ceļi (avatars, failu reģistrācija) un Classroom lieto `getAuthUser()` ar Auth servera pārbaudi.
- `drosibas-audits` 0 kritisku, 0 augstu, 2 vidēji, 4 zemi, visi izlaboti: Lighthouse atskaitēs bija sesijas sīkdatne (tagad `umask 077`, sīkdatni izņem, sesiju izraksta), servisa atslēgas ceļi uzticējās `claims.sub`, `PERF_USER` tikai demo lietotājs, faila tiesības, `catchUp` ar `gte`. Koda pārskats 3 kļūdas un 3 sīkas, izlabotas: joslas taimeris otram klikšķim, 404 statuss aiz `loading.tsx`, neizdevusies bibliotēkas ielāde tika atcerēta, tukšā čatā `catchUp` nestrādāja. Pašam atrasts: josla neparādījās nekad, jo React sakne ir `document` un `Link` jau izsauc `preventDefault`. Klausītājs tagad ir uz `window`.
- `tekstu-redaktors`: "Ielādē lapu" der. Izlaboti 2 veci teksti "Ielādēju emoji" un "Ielādēju GIF" uz "Ielādē". `dizaina-qa` 0 obligātu, pieņemts 1 ieteikums: gaišajā režīmā josla ir `--accent-ink` (saule uz balta bija 1,6:1).
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 163 no 163, `npm run db:test` 221 tests bez kļūdām. Pilns `npm run test:e2e` 69 no 75, 3 krita un 3 netika palaisti: `atrums.spec.ts` (nebija `<main>` lapā `/atklat`), `failu-skatitajs.spec.ts` (tests skaitīja pogas pirms straumētā čata), `moderesana.spec.ts` (404 aiz `loading.tsx`). Pēc labojumiem šie 3 faili un `faili`, `zinas-izvelne` 11 no 11. `db:attack` netika palaists, RLS nav mainīts.
- Dokumentācija: `IZMAINAS.md` 31. nodaļa, attēli 174 līdz 176, skripts `scripts/docs/perf-screens.ts`.
- Adrianam nekas jauns nav jādara. Nākamais: punkts 34 vēlreiz (telefona Lighthouse čatam un balvām).

#### Nakts 4, cikls 2 (15:44 līdz 16:55): punkts 34, ātrums telefonā (daļēji)
- Cēlonis balvām: `loading.tsx` parādīja Vaibiņu, un virsraksts nāca straumes beigās. Izdzēsts, Lighthouse 390 px 83 uz 89.
- Cēlonis čatam: servera HTML rādīja vecākās ziņas, un saraksts nolēca uz leju tikai pēc JS. Tāpēc lielākais elements gaidīja visus skriptus. Tagad saraksts ir `flex-col-reverse` un atveras apakšā bez JS (attēls 177).
- Čata dati 2 kārtās (bija 4): ziņu vaicājums iegulst `giphy_gifs` un `attachments`. Supabase kārtas visai čata lapai 4. TTFB `npm run perf` 718 uz 525 ms (bez `Suspense`).
- Čats vairs nav aiz `Suspense`. Pēdējo 6 ziņu attēliem `preload` galvā ar `no-referrer`.
- `lib/after-load.ts`: Supabase klients, klātbūtne, koda iekrāsošana un kustīgais GIF (948 KB demo čatā) ielādējas pēc `load`. Līdz tam GIF rāda nekustīgu kadru.
- `PERF_LCP_TRACE=1 npm run perf` izdrukā LCP kandidātus telefona skatā.

| Lapa | Lighthouse 390 px bija | tagad | 1440 px bija | tagad |
|---|---|---|---|---|
| `/` | 95 | 92 | 100 | 100 |
| `/atklat` | 90 | 96 | 99 | 99 |
| `/g/vaibo/forums` | 86 | 85 | 97 | 97 |
| `/g/vtdt-web/cats` | 79 | 81 | 98 | 98 |
| `/g/vtdt-web/pasakumi` | 86 | 86 | 99 | 99 |
| `/balvas` | 83 | 89 | 99 | 100 |
| `/vaibo-plus` | 87 | 87 | 99 | 99 |
| `/compilo` | 90 | 90 | 100 | 100 |

- Neizdevās: čats telefonā 81, mērķis 85. Lighthouse lēnā 4G simulācija pieskaita attēlam visus skriptus, kas sākuši lādēties pirms tā (360 līdz 460 KB). Pārbaudīts un atmests: attēli caur tās pašas adreses pārsūtīšanu (`/faili/`) rezultātu nemainīja, eksperiments atcelts. Reālā mērījumā ar 4 reizes lēnāku CPU attēls parādās pēc 1,18 s. Nākamais solis: mazāk JS čata lapā (kanālu skati un `Composer` daļas ar `dynamic`), tad mērīt vēlreiz.
- Lēmums: čata TTFB ar `Suspense` bija 377 ms, bez tā 525 ms. Atstāts bez `Suspense`, jo saturs ir redzams agrāk un nav ielādes ekrāna.
- Lēmums: `/` 95 uz 92 un forums 86 uz 85 ir Lighthouse svārstību robežās (līdz 8 punktiem), šo lapu kods nav mainīts.
- Neizdevās pirmajā reizē: vecais `next start` palika portā 3100, un viens mērījums bija ar veco būvi. Tagad serveri aptur pēc porta.
- `drosibas-audits` 0 kritisku, 0 augstu, 1 vidējs, 2 zemi, visi izlaboti (`preload` ar `no-referrer`, LCP izdrukā nav elementa teksta, `PERF_LCP_TRACE` izraksta sesiju). Jaunu saskarnes tekstu nav, `tekstu-redaktors` nav vajadzīgs.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 163 no 163, pilns `npm run test:e2e` 75 no 75 (13,1 min). Datubāze nav mainīta.
- Dokumentācija: `IZMAINAS.md` 32. nodaļa, attēli 177 līdz 180, skripts `scripts/docs/perf-phone-screens.ts`.
- `dizaina-qa` 0 obligātu no šīm izmaiņām. Atrasta vecāka kļūda: balvu kartītē poga "Paņemt balvu" ir tajā pašā krāsā kā kartīte un izskatās pēc teksta (`RedeemButton.tsx`). Labot nākamajā K ciklā ar variantu `onRaised`. Vietturis telefonā nogriezts, to noteica Adrians, nemainīts.
- Adrianam nekas jauns nav jādara. Nākamais: cikls 3 ir K (sākt ar balvu pogu, 9 datubāzes kļūdu teksti). Punkts 34 paliek atvērts čatam telefonā.

#### Nakts 4, cikls 3 (16:52 līdz 17:45): K cikls
- Balvu poga: "Paņemt balvu" bija tajā pašā krāsā kā kartīte. Jauns `Button` variants `onColor` (balts, #0e1020, 18,9:1). Neaktīvā poga abos režīmos tumša #2a2e55 ar slēdzeni (gaišajā režīmā bija 1,22:1 pret aktīvo).
- Migrācija v34 (uzlikta Supabase, `db-sargs`): 9 teksti "bloķēt" uz "aizliegt ienākt", klasē "skolotājs", aizliegtajam "Šajā grupā tev ir aizliegts ienākt.", tiesības pirms "Grupa nav atrasta.", `rpc_club_ban(p_club, p_user)` cilvēkam, kas nav biedrs (izdzēš pieteikumu, 30 minūtē), "Sevi izņemt nevar.", `moderate_report` teksti ar punktu un "Nezināma darbība.". DB testi 222 līdz 228, mainīti 104, 119, 166, 194, 215 līdz 219.
- Saskarne: pieteikumu rindā "Aizliegt ienākt" ar apstiprinājuma logu (`MemberManager.tsx`, `banApplicant`).
- Lomu gājiens tagad ietver `/compilo` 390 un 1440 px. Jauns tests ļaunam Compilo koda gabala nosaukumam (HTML, emoji, 81 zīme).
- `drosibas-audits` 0 kritisku, 0 augstu, 4 zemi: 3 izlaboti (klases atklāšana svešiniekam, "izņēmis" pieteicējam, aizliegums bez apstiprinājuma), atstāts "Lietotājs nav atrasts." (uuid nevar uzminēt). `tekstu-redaktors` 1 poga un 4 SQL teksti izlaboti. `dizaina-qa` 1 obligāts (gaišā režīma neaktīvā poga) izlabots, pieņemts ieteikums par slēdzeni. Atlikti ieteikumi: tumša poga uz saules kartītes (balta 1,51:1 pret kartīti), XP zīmes rādiuss.
- Neizdevās pirmajā reizē: ekrānuzņēmumu skripta `cleanupTestUsers` skrēja vienlaikus ar `db:attack` un izdzēsa tā fikstūras (4 Storage uzbrukumi "fikstūras objekts nav atrasts"). Atsevišķi palaists `db:attack` 2 reizes 480 no 480. Pašu palaists `npm run dev` bez `CLASSROOM_MOCK=1`, Playwright to izmantoja, un krita `klase.spec.ts`. Pēc servera apturēšanas 10 no 10.
- `npm audit` 0, atslēgu paraugi git vēsturē 0, repozitorijā tikai `.env.example`.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 163 no 163, `npm run db:test` 228 testi bez kļūdām, `npm run db:attack` 480 no 480, pilns `npm run test:e2e` 77 no 77 (13,8 min).
- Dokumentācija: `IZMAINAS.md` 33. nodaļa, attēli 181 līdz 185, skripts `scripts/docs/k3-screens.ts`.
- Adrianam nekas jauns nav jādara. Nākamais: punkts 34 (čats telefonā zem 85) vai 21 (Stripe, gaida atslēgu).

#### Nakts 4, cikls 4 (17:41 līdz 18:50): punkts 34, ātrums (pabeigts, čats telefonā pārcelts uz F 34b)
- Mērīts: čata JS 322 KB gzip, no tiem apmēram 50 KB logi, kas atveras tikai ar klikšķi, un apmēram 30 KB pārējo kanālu kods. Lighthouse čata LCP attēls ir 1 KB, bet simulācija to gaida aiz fontiem, JS un foruma iepriekšielādes.
- Labots: logi pēc vajadzības (`components/lazy/sheets.tsx`), Cmd+K (`LazySearchPalette`) un profila kartīte ar `next/dynamic`, `emojiName` uz `lib/emoji/name.ts`, čats savā mapē `app/(app)/g/[slug]/cats`, kopīgā daļa `components/club/channel-page.tsx`, foruma iepriekšielāde pēc `load` (`usePrefetchAfterLoad`), GIF pelēks laukums līdz `load`, kustīgais tikai ekrānā un 1,5 s vēlāk, failu saišu kešs serverī 5 min.

| Lapa | JS gzip bija, KB | tagad, KB | Lighthouse 390 px bija | tagad | 1440 px bija | tagad |
|---|---|---|---|---|---|---|
| `/` | | 184 | 92 | 91 | 100 | 99 |
| `/atklat` | | | 96 | 90 | 99 | 99 |
| `/g/vaibo/forums` | 322 | 263 | 85 | 87 līdz 91 | 97 | 97 līdz 98 |
| `/g/vtdt-web/cats` | 322 | 273 | 81 | 82 | 98 | 99 |
| `/g/vtdt-web/pasakumi` | 322 | 263 | 86 | 86 | 99 | 100 |
| `/balvas` | | | 89 | 89 | 100 | 100 |
| `/vaibo-plus` | | | 87 | 89 | 99 | 99 |
| `/compilo` | | | 90 | 90 | 100 | 100 |

- `npm run perf` (1440 px): LCP visām 12 lapām no 188 līdz 1000 ms, TTFB no 125 līdz 611 ms. `/` un `/atklat` 390 px atšķirība ir Lighthouse svārstību robežās, šo lapu kods nav mainīts.
- Neizdevās: čats telefonā 82, mērķis 85. Pārbaudīts un atmests: `await import()` servera lapā JS komplektu nesadalīja (Next ņem visu, ko lapa importē). Atlikušais: fonti 135 KB (`latin-ext` latviešu burtiem vajadzīgs), JS ~270 KB, attēls no Supabase ar jaunu savienojumu. Punkts 34b ar soļiem (LazyMotion, sīktēli) sadaļā F.
- Lēmums: punkts 34 atzīmēts `[x]`, atlikušais ir F 34b, pēc Adriana tempa noteikumiem 17:56 (`docs/NAKTS_CIKLS.md`). `STRIPE_SECRET_KEY` tagad ir `.env.local` (testa režīms). Nākamais cikls (5) ir K cikls pēc jaunā noteikuma "katrs piektais", tad punkts 21.
- Lēmums: failu saišu kešs ir droši, jo Storage un tabulas politika abas ir `attachment_visible(id, auth.uid())`, un kešu skatās tikai rindām, kas tikko izlasītas caur RLS. Jaunais augšupielādes ceļš (servisa klients) kešu nelieto.
- `drosibas-audits` 0 kritisku, 0 augstu, 3 zemi, 2 izlaboti (`cache: false` servisa rindām, keša laiks no `SIGNED_TTL_S`), 1 apvienots ar koda pārskatu. Koda pārskats 1 vidējs (neizdevusies JS ielāde aizstāja visu čatu ar kļūdas ekrānu, tagad logs "Neizdevās atvērt") un 4 zemi, izlaboti 3 (GIF `alt`, keša secība, `eager` GIF), atstāts: pirmais klikšķis lēnā tīklā pirms fona ielādes neko nerāda.
- `tekstu-redaktors`: "mēģini vēlreiz" uz "pamēģini vēlreiz". `dizaina-qa` 2 obligāti, abi vecāki un izlaboti: meklēšanas vietturis telefonā nogriezts (tagad "Meklē cilvēkus, grupas, tēmas" un `text-ellipsis`), emoji pogas 42 px (telefonā 7 kolonnas, ~48 px). Atlikti ieteikumi: fons aiz emoji loga neaptumšojas ekrānuzņēmumā, `:lying_face:` rinda telefonā, "Raksti / lai red" nogriezts telefonā.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 168 no 168, pilns `npm run test:e2e` 77 no 77 (13,8 min), pēc dizaina labojumiem `emoji` un `draugi` 7 no 7. Datubāze nav mainīta.
- Dokumentācija: `IZMAINAS.md` 34. nodaļa, attēli 186 līdz 189, skripts `scripts/docs/k4-lazy-screens.ts`.
- Neizdevās: cikls ilga 69 minūtes, jaunais limits ir 40. Tempa noteikumus cikls ieraudzīja tikai commit brīdī. Pilns e2e un 3 aģentu pārbaudes palaisti pēc vecajiem noteikumiem.
- Adrianam nekas jauns nav jādara.

#### Nakts 4, cikls 5 (18:36 līdz 18:57): K cikls, lomu gājiens klasei
- Jauns `e2e/lomas-klase.spec.ts`: skolotājs, skolēns, svešinieks un viesis, lapas `uzdevumi`, `cats`, `iestatijumi`, 390 un 1440 px. HTML ar `onerror` un `<script>` uzdevuma nosaukumā, aprakstā un iesniegumā parādās kā teksts, `window.__xss` netiek iestatīts. 5 no 5.
- Kļūdu kodā nav. Testa sākotnējās gaidas bija nepareizas divās vietās: svešinieks iestatījumu lapu nedabū vispār, un privātas grupas nosaukumu aizslēgtajā skatā redz, jo no turienes piesakās (`LockedClub`).
- Ātruma ierobežojumi augšupielādei (`lib/actions/files.ts`), GIF (`/api/gif`) un draugiem (v19b) jau bija.
- `npm audit` 0, atslēgu paraugi git vēsturē 0, repozitorijā tikai `.env.example`.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 0 krītošu, `npm run db:test` 0 krītošu, pilns `npm run test:e2e` 82 no 82 (13,5 min). Datubāze un saskarne nav mainītas, tāpēc `drosibas-audits`, `dizaina-qa` un `tekstu-redaktors` nav palaisti.
- Dokumentācija: `IZMAINAS.md` 35. nodaļa, attēls 190.
- Adrianam nekas jauns nav jādara. Nākamais: punkts 21 (Stripe, `STRIPE_SECRET_KEY` ir `.env.local`).

#### Nakts 4, cikls 6 (18:55 līdz 19:12): punkts 21, Stripe (daļēji, Vercel un Discord gaida)
- Pirkums vienā solī: "Ieslēgt" uzreiz atver Stripe Checkout latviski, Vaibo krāsās (`branding_settings`, poga `#ffcb3d` kontrasta dēļ), tikai karte, ar testa kartes padomu (`CHECKOUT_LOOK` failā `lib/stripe.ts`).
- Jauna lapa `/vaibo-plus/paldies`: Vaibiņš `mirklis`, "Vaibo+ ir ieslēgts", datums datīvā (`formatUntilDate`, 2 vienībtesti), poga "Atvērt Vaibo+". Lapa pati pārbauda Checkout sesiju Stripe, tāpēc Vaibo+ ieslēdzas arī bez webhook. Kopīgā funkcija `lib/stripe-sync.ts` (webhook un lapa).
- "Pārvaldīt abonementu" (`openBillingPortal`) atver Stripe Customer Portal: rēķini, kartes maiņa, atcelšana perioda beigās, bez plāna maiņas. Abonentam mēneša poga vairs nerāda "Ieslēgt".
- `STRIPE_WEBHOOK_SECRET` no `stripe listen --print-secret` ierakstīts `.env.local`. Webhook ar `stripe listen` atbildēja 200 uz `checkout.session.completed` un `invoice.paid`.
- `scripts/test-cleanup.ts` atceļ testa abonementus Stripe un dzēš testa maksājumus (trigeris `protect_payments` izslēgts tikai tajā transakcijā).
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 170 no 170, `npm run db:test` 0 krītošu, e2e `stripe-pirkums` (ar webhook un bez tā), `vaibo-plus`, `flow` 4 no 4. Datubāze nav mainīta.
- `drosibas-audits` 0 kritisku, 0 augstu, 1 vidējs izlabots (portāls ņēma jebkuru konfigurāciju, tagad tikai `metadata.app = vaibo`), 4 zemi: izlabots `expectedUser` lapā `paldies`; atstāti `stripe_customer_id` atjaunošana (migrācija), Stripe izsaukumu limits lapai `paldies`, `test-cleanup` aizsardzība pret produkcijas bāzi (testi iet uz mākoņa bāzi).
- `dizaina-qa` 4 vidēji un 3 zemi, izlaboti 5 (dubults abonements, pogas kontrasts, `PortalButton` telefonā, datuma locījums, `role="status"` virsrakstam). Atstāti: Stripe logo un portāla krāsas (Dashboard). `tekstu-redaktors` 6 teksti.
- Neizdevās: Vercel, jo `npx vercel whoami` saka, ka nav ielogojies. Discord, jo nav `DISCORD_BOT_TOKEN`.
- Piezīme: `stripe listen` izdrukāja lokālo webhook atslēgu sesijas žurnālā. Tā der tikai Stripe CLI pārsūtīšanai uz `localhost`, produkcijai vajag atsevišķu galapunktu ar savu atslēgu.
- Dokumentācija: `IZMAINAS.md` 36. nodaļa, attēli 191 līdz 195 (`ATTELI=1 npx playwright test e2e/stripe-pirkums.spec.ts`).

#### Nakts 4, cikls 7 (19:29 līdz 19:50): punkts 31 C un C++, punkts 21 klienta maiņa
- C un C++ strādā pārlūkā. Clang un LLD no `@yowasp/clang` 22.0.0-git20695-13 (ISC), ielādē no jsDelivr pēc pirmās palaišanas, 104 MB, gaita statusa rindā. Piston ceļš nav vajadzīgs.
- Programma ir `wasm32-wasi`, un WASI daļa ir pašu rakstīta: izvade, ievade, pulkstenis, nejauši skaitļi. Failu un tīkla funkcijas atgriež 52, tāpēc `fopen` dod `NULL`.
- Lēmums: kompilators no jsDelivr ar piespraustu versiju. `public/` mapē 104 MB nav. Smilškastes CSP atļauj tikai mapi `.../@yowasp/clang@22.0.0-git20695-13/gen/`.
- Pēc kompilācijas kļūdas vai avārijas statuss rāda "Kļūda, skaties izvadi". Ielādes rinda pazūd, kad programma sāk darboties.
- Migrācija v35: `record_payment` atjauno `stripe_customer_id`, NULL patur veco. `lib/stripe-sync.ts` sūta `null` tukšas virknes vietā. Uzlikta mākonī ar `db:apply`.
- `drosibas-audits` 0 kritisku, 0 augstu, 1 vidējs, 4 zemi. Izlaboti 3 zemi: Proxy ar `Object.hasOwn`, `schema.sql` sakrīt ar v35, komentārs par CSP. Atstāts vidējais: Clang failiem nav SHA-256 pārbaudes (SRI), jo `bundle.js` atrod wasm caur `import.meta.url`. Atstāts zemais: `..%2f` ceļš jsDelivr nav pārbaudīts.
- Atstāts no audita: vēla vecā rēķina atkārtojums var atgriezt veco klientu un statusu `active`.
- `dizaina-qa` 2 obligāti, abi izlaboti: statuss pēc kļūdas, ielādes rinda. Ieteikumi izlaboti: `tabular-nums`, paziņojums reizi 25 MB, "Pirmā reize ir lēnāka". Atstāts: attēliem 196 un 198 ritināšana atšķiras no 200. `tekstu-redaktors` 3 teksti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 171 no 171, `npm run db:test` 0 krītošu. E2e `compilo`, `compilo-smilskaste`, `compilo-saglabat`, `flow` 12 no 12, `stripe-pirkums` 1 no 1.
- Dokumentācija: `IZMAINAS.md` 37. nodaļa, attēli 196 līdz 201 (`npx tsx scripts/docs/compilo-c-screens.ts`).
- Adrianam nekas jauns nav jādara. Nākamais: punkts 32 (Compilo SQL ar PGlite). Punkts 21 gaida `npx vercel login` un Discord atslēgas.

#### Nakts 4, cikls 8 (19:43 līdz 19:58): punkts 32 Compilo SQL (daļēji)
- Punkts 21 joprojām gaida: `npx vercel whoami` saka "Logged out", `DISCORD_BOT_TOKEN` nav. Tāpēc ņemts punkts 32.
- SQL valoda Compilo: PGlite 0.6.3 (PostgreSQL 17 WASM, Apache-2.0), 15 faili, 16 MB `public/compilo-vendor/pglite/`. Darbinieks `lib/compilo/runner-sql.ts` tajā pašā smilškastē, CSP nav mainīts.
- Lēmums: smilškastei nav krātuves, tāpēc datubāze ir atmiņā. Pēc izdevušās palaišanas `dumpDataDir("gzip")` (ap 4,4 MB) iet uz lapu, lapa glabā IndexedDB ar lietotāja id (`lib/compilo/sql-store.ts`). Kļūdaina palaišana neko nesaglabā.
- Rezultātu tabula (līdz 500 rindām, 100 kolonnām, 1000 zīmēm šūnā), PostgreSQL kļūda ar "Sīkāk", sadaļa "Tabulas" ar PK un FK, funkcijas, "Atiestatīt datubāzi". PGlite `affectedRows` vairākiem vaicājumiem summējas, tāpēc skarto rindu skaitu nerāda.
- Migrācija v36: `compilo_snippets.language` atļauj `sql`. Uzlikta mākonī ar `db:apply`, DB tests 230.
- `drosibas-audits` 0 kritisku, 0 augstu, 1 vidējs izlabots: JS vai Python kods varēja sūtīt viltotu `sql` ziņu un pārrakstīt SQL datubāzi. Tagad smilškaste pārsūta tikai no SQL darbinieka, lapa pieņem tikai SQL palaišanā un pārbauda formu. Izlaboti 2 zemi: svešs SQL no saites darbojas pagaidu datubāzē, tabulas ieskaita izvades limitā. Atstāti 2 zemi: datubāze paliek IndexedDB pēc izrakstīšanās, migrācijā `drop` un `add` bez `begin` (`db:apply` katru failu laiž transakcijā).
- `dizaina-qa` 4 obligāti, izlaboti 3: shēma telefonā zem izvades, SQL cilne telefonā redzama (`min-w-12`), rinda "Tabulas" 44 px. Ieteikumi izlaboti: "Kļūda:" un "Sīkāk:", šūnām tikai apakšējā līnija. Atstāts: gaišā režīma attēli, latvisks paskaidrojums kļūdai 23503. `tekstu-redaktors` 2 teksti, arī "21 rinda".
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 173 no 173, `npm run db:test` 0 krītošu, e2e `compilo-sql`, `compilo`, `compilo-smilskaste`, `compilo-saglabat`, `flow` 13 no 13.
- Dokumentācija: `IZMAINAS.md` 38. nodaļa, attēli 202 līdz 205 (`npx tsx scripts/docs/compilo-sql-screens.ts`).
- Palika no punkta 32: Supabase Storage kopija, "Vēsture", eksports un imports, ER shēma, skolotāja skats, SQL uzdevumi. Adrianam nekas jauns nav jādara.

#### Nakts 4, cikls 9 (19:57 līdz 20:10): punkts 32 Compilo SQL, otrā daļa
- Punkts 21 joprojām gaida: `npx vercel whoami` saka "Logged out", `DISCORD_BOT_TOKEN` un `DISCORD_GUILD_ID` nav.
- "Eksportēt .sql": īsts `pg_dump` no `@electric-sql/pglite-tools` 0.5.3 (Apache-2.0, 0,76 MB wasm) smilškastes darbiniekā, `--no-owner --no-privileges --inserts`, līdz 5 MB teksta. Faili `public/compilo-vendor/pglite-tools/` (kopē `scripts/compilo-vendor.ts`). CSP nav mainīts.
- "Importēt .sql": fails līdz 2 MB iet lietotāja paša datubāzē. `prepareSqlImport` izmet psql `\` rindas un pieliek `reset all`, jo `pg_dump` iestata tukšu `search_path`.
- "Vēsture": 20 izdevušies vaicājumi `localStorage`, viesim `sessionStorage`. ER shēma: SVG no `erLayout` (`lib/compilo/er-layout.ts`), telefonā ritinās uz sāniem.
- Lēmums: "Jauna datubāze" (vairākas datubāzes vienam lietotājam) atlikta, līdz ir Storage kopija. Tagad ir viena datubāze ar "Atiestatīt".
- `drosibas-audits` 0 kritisku, 0 augstu, 1 vidējs izlabots (viesu vēsture kopīgā datorā, tagad `sessionStorage`). Izlaboti 2 zemi: lejupielāde tikai pēc pogas, statuss pēc neizdevušās darbības. Atstāti 4 zemi: palaišana kamēr IndexedDB lādējas svešā koda gabalā, dump izmērs pārbaudīts pēc `pg_dump`, `ALTER DATABASE` importā paliek momentuzņēmumā, vēsture paliek pēc izrakstīšanās.
- `dizaina-qa` 3 obligāti, izlaboti 2 (diagramma telefonā, rādiusi 8 un 12 px) un ieteikums bez kontūrām. Atstāts: gaišā režīma attēli, 4 pogas telefonā aizņem 2 rindas. `tekstu-redaktors` 4 teksti, atrasta statusa kļūda pēc importa (izlabota).
- Pārbaudes: `npm run build` bez kļūdām, `npm run test:unit` 182 no 182, `npm run db:test` 0 krītošu, e2e `compilo-sql`, `compilo`, `compilo-smilskaste`, `compilo-saglabat`, `flow` 14 no 14. Datubāze nav mainīta.
- Dokumentācija: `IZMAINAS.md` 39. nodaļa, attēli 206 līdz 209 (`npx tsx scripts/docs/compilo-sql-screens.ts`).
- Adrianam nekas jauns nav jādara.

#### Nakts 4, cikls 10 (20:08 līdz 20:35): K cikls, Compilo SQL un C, vecs Stripe rēķins
- Jauns `e2e/compilo-launi.spec.ts`, 4 testi. HTML un emoji SQL tabulu, kolonnu un funkciju nosaukumos ir teksts sarakstā, ER shēmā, rezultātos un vēsturē. `COPY FROM PROGRAM`, `pg_read_file` un `dblink` neko neatklāj. Viltota `sql` ziņa no JavaScript nemaina IndexedDB datubāzi (pārbaudīts pēc pārlādes). C `fopen` dod `NULL`. Kļūdu Compilo kodā nav.
- Atrasts: `COPY FROM PROGRAM` PGlite iestrēgst līdz 10 s limitam, palaišana netiek saglabāta. Atstāts (zems).
- Migrācija v37 (`db-sargs`, uzlikta mākonī): `record_payment` ar to pašu Stripe ID neko nemaina. Rēķins ar agrākām perioda beigām ieraksta maksājumu, bet klients, abonements, statuss un `plus_until` paliek. DB testi 231 un 232.
- `drosibas-audits` 1 augsts: jauns abonements ar agrākām perioda beigām tiktu ignorēts. Izlabots ar `startCheckout`: serveris aizliedz otru abonementu, kamēr pirmais darbojas (agrāk to slēpa tikai poga, un bija iespējama dubulta maksa). Ar vienu mēneša cenu cita ceļa uz agrāku periodu nav.
- Lēmums: vienādas perioda beigas ar jaunu rēķinu atkal uzliek `active`. Tā ir pareiza uzvedība, kad samaksā `past_due` rēķinu. Atstāti zemi: divi vienlaicīgi pirmie rēķini (abonementa ID no pēdējā), NULL periods (`stripe-sync.ts` to jau aptur).
- Testu labojumi pēc audita: pārlāde pēc viltotās ziņas, `COPY` jārāda "Apturēts" vai "Kļūda", skriptu pārbaude pēc `textContent`.
- `npm audit` 0, atslēgu paraugi git vēsturē 0, repozitorijā tikai `.env.example`.
- Pārbaudes: `npm run build` bez kļūdām, `tsc` 0, `npm run db:test` 0 krītošu, `npm run lint` 0, pilns `npm run test:e2e` 89 no 89 (15,3 min), pēc labojumiem `compilo-launi`, `stripe-pirkums`, `flow` 6 no 6.
- Dokumentācija: `IZMAINAS.md` 40. nodaļa. Saskarne nav mainīta, tāpēc `dizaina-qa` un attēlu nav. Jauns kļūdas teksts `startCheckout` (redzams tikai, apejot pogu).
- Adrianam nekas jauns nav jādara.

#### Nakts 4, cikls 11 (20:29 līdz 20:43): punkts 32 Compilo SQL, mākoņa kopija
- Punkts 21 joprojām gaida: `npx vercel whoami` saka "Logged out", `DISCORD_BOT_TOKEN` un `DISCORD_GUILD_ID` nav.
- Ielogota lietotāja SQL datubāze glabājas arī Supabase Storage: privāts spainis `compilo-sql`, viens fails `<id>/main.tar.gz`, 20 MB, tikai `application/gzip`. Migrācija v38 (4 politikas tikai precīzajam ceļam), uzlikta mākonī.
- `lib/compilo/sql-cloud.ts` un `components/compilo/useSqlCloud.ts`. Atverot SQL, `planCloudSync` salīdzina eTag: augšupielādē, lejupielādē, izdzēš vietējo vai neko. Augšupielāde 3 s pēc palaišanas ar SQL tekstu. Tukša palaišana neko neaugšupielādē.
- Lēmums: neaugšupielādētas izmaiņas šajā pārlūkā uzvar pār mākoni. Divos datoros vienlaikus pēdējā augšupielāde pārraksta otru.
- Atrasts testā: PGlite Blob tips ir `application/x-gzip`, spainis to atteica (415). Augšupielāde pārveido Blob uz `application/gzip`.
- `drosibas-audits`: 26 dzīvi mēģinājumi ar svešu failu, visi atteikti. 1 augsts izlabots: fails palika pēc konta dzēšanas. Tagad to dzēš `test-cleanup` un `storage:gc` (migrācija v38b, `GC_BUCKETS`). Zems izlabots: `compilo_sql_own_path` ar `search_path = ''`, bez `anon`. Atstāts vidējs: parakstīta saite uz savu failu derīga bez sesijas, tāpēc 20 MB failu var dalīt bez "Ziņot". Labojums būtu lejupielāde caur servera maršrutu.
- `db:attack` 482 pārbaudes, 472 PASS. 10 FAIL ir testa dati, ko paralēli izdzēsa cits tests, `compilo-sql` 4 no 4 PASS. Nākamajā K ciklā palaist atsevišķi.
- `dizaina-qa` 1 obligāts izlabots: statuss "Datubāze atiestatīta citā pārlūkā.". Atstāti ieteikumi: `role="status"` vienmēr DOM, statusa rinda 390 px aizņem 36 px. `tekstu-redaktors` 3 teksti saīsināti.
- Pārbaudes: `npm run build` bez kļūdām, `tsc` 0, `npm run lint` 0, `npm run test:unit` 188 no 188, `npm run db:test` 0 krītošu, e2e `compilo-sql`, `compilo-sql-makonis`, `compilo`, `compilo-launi`, `flow` 13 no 13.
- Dokumentācija: `IZMAINAS.md` 41. nodaļa, attēli 210 un 211.
- Adrianam nekas jauns nav jādara.

#### Nakts 4, cikls 12 (20:43 līdz 20:58): punkts 32 Compilo SQL, skolotāja skats
- Punkts 21 joprojām gaida: `npx vercel whoami` saka "Logged out", `DISCORD_BOT_TOKEN` un `DISCORD_GUILD_ID` nav.
- Klases skolotājs uzdevumu kanālā atver "Skolēnu SQL darbi" (`/g/<klase>/sql`): katram skolēnam tabulas ar PK un FK un pēdējie 10 vaicājumi. Skolēns Compilo SQL redz "Klases skolotāji redz tavu tabulu sarakstu un pēdējos 10 vaicājumus.".
- Migrācija v39 (`compilo_sql_status`, `rpc_save_compilo_sql_status`, `rpc_clear_compilo_sql_status`, `rpc_class_sql_status`) un v39b (trigeris uz `club_members`, 2 s ierobežojums), abas uzliktas mākonī. DB testi 233 līdz 240.
- Lēmums: mākonī glabājas tikai kopsavilkums (līdz 50 tabulām, 10 vaicājumiem, 64 KB). Skolotājs skolēna datubāzes failu neatver. Kopsavilkumu sūta tikai klases skolēns, sveša koda palaišana neko nesūta. Ienākot jaunā klasē, vecais kopsavilkums tiek izdzēsts.
- `profiles` nav `display_name`, tāpēc kartīte rāda segvārdu.
- `drosibas-audits` 0 kritisku, 0 augstu. 1 vidējs izlabots (kopsavilkums palika pēc izstāšanās, v39b). 4 zemi izlaboti: 60 KB robeža klientā, emocijzīmju griešana, 2 s ierobežojums, `key`.
- `dizaina-qa` 3 obligāti, izlaboti 2 (aktīvais kanāls lapā `/sql`, 8 px stūri birkām) un ieteikumi (vaicājumi pārnesas, neitrāls teksts, kolonna bez tiesībām). Atstāts: gaišā režīma attēli. `tekstu-redaktors` 2 teksti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 192 no 192, `npm run db:test` 0 krītošu, e2e `compilo-sql-klase`, `compilo-sql`, `flow` 7 no 7.
- Dokumentācija: `IZMAINAS.md` 42. nodaļa, attēli 212 un 213. Demo kopsavilkumi ir `npm run demo:class`, mākonī nav palaists.
- Adrianam nekas jauns nav jādara. Nākamais: SQL uzdevumi ar automātisku pārbaudi.

#### Nakts 4, cikls 13 (20:57 līdz 21:25): punkts 32 Compilo SQL, uzdevumi ar automātisku pārbaudi
- Punkts 21 joprojām gaida: `npx vercel whoami` saka "Logged out", `DISCORD_BOT_TOKEN` un `DISCORD_GUILD_ID` nav.
- Skolotājs uzdevuma kartītē "Pielikt SQL pārbaudi": sākuma SQL un pareizais vaicājums izpildās pārlūka smilškastē, gaidītais rezultāts saglabājas `assignment_sql_checks`. Skolēns "Risināt SQL": vaicājums izpildās pagaidu datubāzē ar skolotāja tabulām, "Pārbaudīt atbildi" sūta rezultātu uz `rpc_check_sql_assignment`.
- Lēmums: salīdzina datubāzē, gaidītais rezultāts skolēna pārlūkā nenonāk. Iemesls skolēnam: kolonnas, rindu skaits vai rindas. Bez "Rindu secība ir svarīga" rindas salīdzina kā multikopu. Limits 60 pārbaudes 10 minūtēs.
- Lēmums: pareizs darbs iesniedzas pats ar vaicājumu kā tekstu. Skolēns var nosūtīt pareizu rezultātu ar citu vaicājuma tekstu, ja zina rezultātu. Serveris SQL neizpilda.
- Migrācijas v40 (tabulas, 5 `rpc_*`) un v40b, abas mākonī. DB testi 241 līdz 253, `db:attack` +13 mēģinājumi.
- `drosibas-audits`: 1 augsts izlabots (v40b): `rpc_submit_assignment` ļāva iesniegt uzdevumu ar pārbaudi bez pārbaudes. 3 zemi atstāti: iemesls atklāj kolonnu un rindu skaitu, vaicājuma teksts netiek pārbaudīts serverī, uzbrukuma testiem skolēns nav klasē. `db:attack` 495, 484 PASS, 11 FAIL ir fikstūru kļūdas ārpus `classes`.
- `dizaina-qa` 2 obligāti izlaboti: saglabātajam rezultātam nerāda "0 ms", "Skolotāja tabulas" 44 px. Atstāti: gaišā režīma attēli, gaidītā tabula redzama divreiz, "Pārbaudīt atbildi" aktīva pēc pareiza, rindu pārlaušana 390 px, verdikts parādās, kamēr vēl redzama iepriekšējās izpildes kļūda. `tekstu-redaktors` 18 teksti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 202 no 202, `npm run db:test` 0 krītošu, e2e `compilo-sql-uzdevums`, `compilo-sql`, `compilo-sql-klase`, `flow` 11 no 11.
- Dokumentācija: `IZMAINAS.md` 43. nodaļa, attēli 214 līdz 217.
- Adrianam nekas jauns nav jādara. Nākamais: "Jauna datubāze" un mācību ieteikums.

#### Nakts 4, cikls 14 (21:22 līdz 21:47): punkts 32 Compilo SQL pabeigts, vairākas datubāzes un ieteikums
- Punkts 21 joprojām gaida: `npx vercel whoami` saka "Logged out", `DISCORD_BOT_TOKEN` un `DISCORD_GUILD_ID` nav.
- Compilo SQL josla "Galvenā", "Datubāze 2", "Datubāze 3", "Jauna datubāze" un "Dzēst datubāzi". Labajā pusē "Ieteikums" (tabula, primārā atslēga, ārējā atslēga, JOIN un funkcija, skats) ar lietotāja tabulu nosaukumiem.
- Lēmums: vietas ir fiksētas (`main`, `db2`, `db3`), lai citā datorā sarakstu var atjaunot no mākoņa failu nosaukumiem. Galvenās datubāzes atslēgas nemainās, vecie dati paliek.
- Lēmums: klases skolotājs redz tikai galveno datubāzi. Paziņojums skolēnam to pasaka.
- Migrācija v41 (`compilo_sql_own_path` atļauj 3 failus, kopā līdz 60 MB kontam), uzlikta mākonī. `db:attack` 501 no 501 PASS (6 jauni mēģinājumi, iepriekšējās 11 fikstūru kļūmes vairs neparādās).
- `drosibas-audits`: 2 vidēji izlaboti (svešs koda gabals pārslēgšanās laikā varēja ierakstīt rezultātu lietotāja datubāzē, viesa saraksts localStorage). Atstāti 2 zemi: "Dzēst" laikā jau sākta augšupielāde var atstāt failu mākonī, viesa galvenā datubāze IndexedDB paliek nākamajam viesim (tā bija arī pirms šī cikla).
- `dizaina-qa` 2 obligāti izlaboti (poga "Dzēst" 390 px tikai ar ikonu un josla bez pārlaušanas, "Ieteikums" ar trīsstūri), 3 ieteikumi izlaboti. `tekstu-redaktors` 9 teksti.
- Pārbaudes: `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 214 no 214, `npm run db:test` 0 krītošu, e2e `compilo-sql-datubazes`, `compilo-sql-makonis`, `compilo-sql`, `compilo-sql-klase`, `compilo-sql-uzdevums`, `compilo-launi`, `flow` 18 no 18 (`compilo-sql-uzdevums` vienreiz krita kopējā palaišanā, atsevišķi 4 no 4).
- Dokumentācija: `IZMAINAS.md` 44. nodaļa, attēli 218 līdz 221.
- Adrianam nekas jauns nav jādara. Nākamais: punkts 9a (privātās ziņas).

#### Nakts 4, cikls 15 (21:53 līdz 22:30): K cikls, iziešana no grupas un slēptas kļūdas
- `npm run db:attack` atsevišķi (pēc cikla 11 piezīmes): 501 no 501 PASS. `npm audit` 0. Atslēgu paraugi git vēsturē 0, repozitorijā tikai `.env.example`.
- Pilns `npm run test:e2e`: 94 no 95, 5 izlaisti. Vienīgā kļūme ir `grupas-iestatijumi` vecā pārbaude, kuru šis cikls mainīja palaišanas laikā. Pēc labojuma 16 no 16.
- Atstātā kļūda "`leaveClub` bez pogas" izlabota: `components/club/settings/LeaveClub.tsx`, sadaļa "Iziet no grupas" iestatījumos. Biedrs agrāk kanālu "iestatījumi" neredzēja, tagad redz (izņemot galveno grupu).
- Atrasta kļūda: `dbError` rādīja datubāzes tekstu tikai ar garumzīmēm. 27 latviski teksti bez tām ("Vispirms iecel citu administratoru", "Grupa nav atrasta", "Nepietiek XP" u.c.) lietotājam izskatījās kā "Neizdevās. Pamēģini vēlreiz.". Kopīgs `lib/actions/db-message.ts` trim darbību failiem.
- Lēmums: pēdējais kapteinis vienatnē var iziet (tā `rpc_leave_club` darbojas kopš v2), grupa paliek bez biedriem. Atstāts (zems), nākamajā K ciklā.
- `dizaina-qa` 3 obligāti izlaboti: fokuss uz "Palikt", privātai grupai teksts "ar pieteikumu vai kodu", paskaidrojums `text-text`. Ieteikumi izlaboti: biedra skats `max-w-2xl`, sadaļa arī biedram, "Palikt" pirmā. Atstāts: gaišā režīma attēli. `tekstu-redaktors` 1 teksts.
- Pārbaudes: `npm run build` bez kļūdām, `tsc` 0, `npm run lint` 0, `npm run test:unit` 218 no 218, `npm run db:test` 0 krītošu, e2e `iziet-no-grupas`, `grupas-iestatijumi`, `lomas-klase`, `flow` 16 no 16, `birku-parvaldiba` zaļš.
- Dokumentācija: `IZMAINAS.md` 45. nodaļa, attēli 222 un 223. Datubāze nav mainīta, tāpēc `drosibas-audits` nav palaists.
- Adrianam nekas jauns nav jādara.

#### Nakts 4, cikls 16 (22:29 līdz 22:31): netika sākts
- Cikls sākās 22:29, būve beidzas 22:40. Punkts 9a (privātās ziņas) un punkts 21 (Vercel, vajag `npx vercel login`) neietilpst 11 minūtēs kopā ar `npm run build` un testiem.
- Lēmums: kodu nemainīt, lai nepaliek nepabeigta daļa. Nākamajā naktī pirmais ir punkts 9a.
- Adrianam nekas jauns nav jādara.

#### Nakts 4, cikls 17 (22:40): netika sākts
- Cikls sākās 22:40, tieši būves beigu laikā. Kods nav mainīts.
- Nākamajā naktī pirmais ir punkts 9a (privātās ziņas).

## Adrianam jāizdara
- Vercel produkcija: https://vaibo.vercel.app. Vides mainīgie ielikti (production un preview): Supabase URL, anon un service role atslēgas, Stripe atslēga un cena, `STRIPE_WEBHOOK_SECRET` (tikai production), GIPHY, `CLASSROOM_TOKEN_KEY`, `NEXT_PUBLIC_SITE_URL`. Tukšās Discord, GitHub, Google un Stack Exchange atslēgas nav ieliktas: kad tās būs, `npx vercel env add NOSAUKUMS --environment production,preview`.
- Supabase Dashboard, Authentication, URL Configuration (https://supabase.com/dashboard/project/elsqsvmolqmyyruogkau/auth/url-configuration): Redirect URLs pievieno `https://vaibo.vercel.app/**` un `https://vaibo-*-adrians-projects-41958184.vercel.app/**` (priekšskatījumiem). Naktī Supabase piekļuve nestrādāja: keychain prasīja apstiprinājumu.
- Google Cloud, OAuth klients: Authorized JavaScript origins pievieno `https://vaibo.vercel.app`.
- Stripe testa webhook `we_1UmKDu0PoQe5LEKuthzRcA2I` uz `https://vaibo.vercel.app/api/stripe/webhook` (`checkout.session.completed`, `invoice.paid`) izveidots, tā secret ir Vercel. Pārbaudi ar testa karti 4242 4242 4242 4242.
- `npx vercel deploy --prod` no šī datora atteicās būvēt: "Vercel couldn't match the commit author to a Vercel account". Vercel kontam pievieno git e-pastu (Account Settings, Emails) vai pieslēdz GitHub repozitoriju projektam. Līdz tam pārbūvē ar `npx vercel redeploy <pēdējā adrese> --target production`.
- Nomaini Supabase datubāzes paroli (Dashboard, Project Settings, Database, Reset password) un ieliec jauno `.env.local` laukā `SUPABASE_DB_PASSWORD` un `SUPABASE_DB_URL`. Iemesls: drošības audita aģents nejauši izdrukāja paroles pirmās 8 zīmes sesijas žurnālā.
- Stripe lokāli strādā. Webhook lokāli: `stripe listen --api-key <testa atslēga> --forward-to localhost:3000/api/stripe/webhook` (atslēga `.env.local` jau ir).
- Stripe Dashboard (sandbox "New business sandbox"), Settings, Public details: uzņēmuma nosaukums "Vaibo" (tagad Checkout noteikumu tekstā un portālā redzams "New business sandbox"). Settings, Branding: ikona un logo Vaibiņš (`public/vaibins/pamats.svg` kā PNG), krāsas `#15172B` un `#FFCB3D`. Tas mainīs arī klientu portālu.
- `npx vercel login`: bez tā punkts 21 nevar uzlikt Vercel priekšskatījumu, produkciju un Stripe webhook galapunktu.
- Discord, GitHub, Google OAuth atslēgas pēc `docs/DISCORD_SETUP.md`. Callback: `https://elsqsvmolqmyyruogkau.supabase.co/auth/v1/callback`.
- GitHub repozitorijā: secret `SUPABASE_DB_URL` (sesijas pooler, ar jauno paroli) un variable `BACKUP_ENABLED=true`, lai ieslēgtos ikdienas `pg_dump`.
- Supabase Dashboard, Authentication, URL Configuration: pārbaudi, ka Redirect URLs sarakstā ir `http://localhost:3000/**`. Naktī to nevarēja nolasīt. Ja nav un Site URL ir `http://localhost:3000`, ienākšana strādā caur `/` rezerves ceļu.
- Google ienākšana: Supabase Authentication, Providers, Google (Client ID un Secret no Google Cloud). Līdz tam poga rāda "drīz".
- Sevi padarīt par globālo administratoru: Supabase SQL logā `update profiles set is_global_admin = true where username = 'tavs_segvards';`.
- GIPHY Developers: pārbaudi, vai `GIPHY_API_KEY` ir produkcijas atslēga. "Beta" atslēgai ir 100 pieprasījumi stundā, ar daudziem lietotājiem ar to nepietiks.
- Storage tīrīšanai GitHub repozitorijā: secrets `NEXT_PUBLIC_SUPABASE_URL` un `SUPABASE_SERVICE_ROLE_KEY`, variable `STORAGE_GC_ENABLED=true`. Līdz tam tīrīšanu var palaist ar roku: `npm run storage:gc -- --apply`.
- Classroom (punkts 13): Google Auth Platform "Data Access" pievieno `classroom.coursework.students.readonly` un `classroom.coursework.me.readonly`. Supabase Authentication ieslēdz "Allow manual linking". Tad klasē "Piesaistīt Google Classroom" ar savu kontu. Stundas sinhronizācijai GitHub: secrets `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (un esošie Supabase), variable `CLASSROOM_SYNC_ENABLED=true`. Sīkāk `docs/GOOGLE_SETUP.md`.
- Google Classroom tokenu šifrēšana: `CLASSROOM_TOKEN_KEY` no `.env.local` ieliec Vercel vides mainīgajos un GitHub repozitorija secrets (`classroom-sync.yml` to lasa). Bez tās Classroom piesaiste produkcijā neizdodas. Atslēgu nemaini bez `CLASSROOM_TOKEN_KEY_OLD`, citādi skolotājiem jāpiesaista no jauna.
- Vaibo Compilo HTML priekšskatījumam vajag atsevišķu domēnu (piemēram, `vaibo-run.dev` vai Vercel apakšdomēns citā projektā). Tikai tā Chrome to izolē savā procesā: bezgalīga cilpa nesasaldē Vaibo cilni, un WebRTC nevar nolasīt Vaibo lapu. Kad domēns ir, ieraksti to `.env.local` kā `COMPILO_PREVIEW_ORIGIN`.
