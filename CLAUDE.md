# Vaibo: konteksts AI rīkiem

Claude Code šo failu lasa automātiski. Pilnais uzdevums 6 stundu būvei: `docs/NAKTS_BUVE.md`. Produkta loģika: `docs/PRODUKTS.md`. Izskats un teksti: `docs/DIZAINS.md`.

## Kas ir Vaibo
Kopienas lietotne jauniešiem, kas programmē (13–23 gadi, Latvija, galvenokārt tehnikumi). Tā nav "mājaslapa ar sadaļām". Tā izskatās un uzvedas kā Discord: kreisajā malā grupas, blakus kanāli, vidū saruna vai forums, labajā malā cilvēki. Atšķirība no Discord: projekti dod uzlīmes un balvas, pasākumiem ir vietu skaits, un publisko grupu sarunas var lasīt arī bez konta.
VTDT mācību procesa darbs pēc klienta kartītes TL-E0EBB431 (biedru un pasākumu relācijas, vairāki administratori, vietu limits, rezerves kopijas, maksas abonements). Autors: Adrians Kalvis.

## Stack
- Next.js (App Router, TypeScript, Server Actions), Tailwind CSS, `motion` animācijām, hostings Vercel
- Supabase: PostgreSQL, Auth (Discord, GitHub, Google), Realtime čatam, Storage
- Stripe testa režīmā (`sk_test_` vai `rk_test_`): Vaibo+ abonements un dāvanu kodi
- Discord REST: pievienošana serverim, grupas loma, webhook paziņojumiem. Gateway bota nav.
- Stack Exchange API meklēšanai, GIPHY visiem lietotājiem ar `rating=pg`

## Datubāze
Pamats ir pārbaudīts: `supabase/schema.sql` (20 tabulas), `rls.sql`, `seed.sql`, `test.sql` (14 testi, tikai lokālam PostgreSQL). Jaunās tabulas un izmaiņas ir aprakstītas `docs/NAKTS_BUVE.md` 3. posmā un nāk kā migrācijas mapē `supabase/migrations/`.
- Noteikumi dzīvo datubāzē: CHECK, UNIQUE, ārējās atslēgas, trigeri, funkcijas ar FOR UPDATE.
- Jutīgās tabulās pārlūks neraksta tieši. Tikai `rpc_*` funkcijas: `rpc_register`, `rpc_cancel`, `rpc_complete_quest`, `rpc_redeem` un jaunās.
- Grupā ne vairāk kā 5 administratori. Galvenajā grupā administratori ir tikai `is_global_admin`.
- `profiles.xp` ir tērējamais atlikums. Līmeni rēķina no `xp_events` pozitīvo ierakstu summas.

## Nemaināmie noteikumi
- Lietotāji ir nepilngadīgi: privātās ziņas ir tikai starp savstarpēji apstiprinātiem draugiem (Adriana lēmums 07.12., noteikumi BACKLOG punktā 9a), katram ierakstam ir "Ziņot", netiek glabāts dzimšanas datums un karšu dati. Globālie administratori redz arī privāto grupu saturu.
- Visa saskarne latviski. Kods un mainīgie angliski.
- Nekādu izdomātu skaitļu un atsauksmju publiskajās lapās. Skaitļi nāk no datubāzes. Demo dati ir atzīmēti ar `is_demo` un izdzēšami ar vienu komandu.
- Atslēgas tikai `.env.local` un Vercel. `.env*` netiek commitots (izņemot `.env.example`).
- Maskots Vaibiņš ir apstiprināts 08.12.: dzeltens lūsis ar zilām austiņām un violetu hūdiju, 6 noskaņas mapē `public/vaibins/`. Šos failus nepārzīmē un nemaini, jaunas noskaņas nezīmē. Pielietošana ir BACKLOG punktā 33.
