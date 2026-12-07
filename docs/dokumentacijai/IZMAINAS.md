# Vaibo izmaiņas pēc prototipa apskates

Šajā dokumentā katra nodaļa apraksta vienu funkciju vai labojumu, kas izdarīts pēc tam, kad Adrians 07.12.2026. apskatīja prototipu. Katrā nodaļā ir aprakstīts, ko izmaiņa dod lietotājam, kā tā ir uzbūvēta, kuru prasību tā izpilda, kādi testi to pārbauda un kuri attēli to parāda. Attēli atrodas mapē `docs/dokumentacijai/atteli/`.

## 1. Prototipa saglabāšana

Pirms jebkādām izmaiņām prototips tika saglabāts ar Git tagu `prototips-v1`. Tags norāda uz commit `59f6169` un ir nosūtīts uz GitHub repozitoriju. Ja kāda nakts izmaiņa salauž lietotni, pie apstiprinātā prototipa var atgriezties ar komandu `git checkout prototips-v1`. Šo tagu nakts būves laikā nekad nepārvieto.

## 2. Virsraksti bez saukļiem

### Ko tas dod lietotājam
Lietotājs lapās redz virsrakstus, kas izklausās pēc parastas runas. Iepriekš lielākā daļa lielo virsrakstu bija veidoti kā sauklis no diviem īsiem teikumiem, piemēram, "Tu uztaisi. Mēs atsūtām." vai "Tas pats Vaibo. Tikai spīd.". Adrians norādīja, ka šādi teksti izklausās pēc mākslīgā intelekta rakstītas reklāmas. Tagad katrs virsraksts ir viens teikums vai lietas nosaukums, ko jaunietis varētu pateikt klasesbiedram, piemēram, "Ko var dabūt par XP" vai "Kas notiek šonedēļ".

### Kā tas uzbūvēts
Izkārtojums un krāsas netika mainītas. Divkrāsu virsraksti palika divās rindās, bet tagad abas rindas ir viens teikums, kas pārlauzts dabiskā vietā. Katram virsrakstam tika uzrakstīti pieci varianti, un tika izvēlēts tas, kas visvairāk līdzinās sarunai. Mainītie faili:
- `app/page.tsx` (sākumlapa: galvenais virsraksts, pasākumi, balvas, tēmas, Vaibo+, noslēgums);
- `app/(app)/balvas/page.tsx`, `app/(app)/atklat/page.tsx`, `app/(app)/vaibo-plus/page.tsx`, `app/ienakt/page.tsx`, `app/davana/[kods]/page.tsx`;
- `components/onboarding/Onboarding.tsx` (pirmās ienākšanas soļi);
- `components/club/views/ChatChannel.tsx`, `components/club/views/ProjectsChannel.tsx`, `components/shell/TopStatus.tsx` (paskaidrojuma joslas);
- `app/layout.tsx` (lapas apraksts meklētājiem).

Pēc pārbaudes 390 px platumā divi sākumlapas virsraksti lūza trīs un piecās rindās. Galvenā virsraksta pirmā rinda "Par projektu" bija 354 px plata, bet laukums ir 350 px. Telefonā virsraksta izmērs samazināts no 60 px uz 56 px, noslēguma teikums no 48 px uz 44 px un saīsināts līdz "Uztaisi kaut ko līdz piektdienai". Vaibo+ lapas virsraksts saīsināts līdz "Tavs profils ar Vaibo+", lai telefonā tas ietilpst divās rindās. Datorā izmēri nav mainīti.

Pilna tabula "bija, tagad" ir `docs/PROGRESS.md` sadaļā "Nakts 2".

### Kuru prasību tas izpilda
Adriana piezīme pēc prototipa apskates (`docs/BACKLOG.md` punkts 1) un `docs/DIZAINS.md` sadaļa "Teksti v2".

### Kā tas pārbaudīts
Visi jaunie teksti izlaisti caur aģentu `tekstu-redaktors`, kas pārbauda gramatiku un noteikumus no `docs/DIZAINS.md`. Playwright tests `e2e/flow.spec.ts` meklē jaunos virsrakstus sākumlapā ("Par projektu"), grupu lapā ("Atrodi grupu") un ienākšanas plūsmā ("Kas tev patīk"), tāpēc vecs teksts testu neizietu. Meklēšana ar regulāro izteiksmi visos `.tsx` failos apstiprināja, ka nevienā virsrakstā vairs nav divu īsu teikumu.

### Attēli
- 1. attēls. Sākumlapa ar jaunajiem virsrakstiem, 1440 px (`atteli/01-sakumlapa-1440.png`).
- 2. attēls. Sākumlapa telefonā, 390 px (`atteli/02-sakumlapa-390.png`).
- 3. attēls. Balvu lapa ar virsrakstu "Ko var dabūt par XP", 1440 px (`atteli/03-balvas-1440.png`).
- 4. attēls. Ienākšanas lapa ar virsrakstu "Ienāc ar kontu, kas tev jau ir", 390 px (`atteli/04-ienakt-390.png`).
- 5. attēls. Vaibo+ lapa ar virsrakstu "Tavs profils ar Vaibo+", 390 px (`atteli/05-vaibo-plus-390.png`).

Virsrakstu pārbaudi 390 un 1440 px platumā veica aģents `dizaina-qa`. Mazākais krāsainā virsraksta kontrasts ir 5,33:1 (zaļais gaišajā režīmā), prasība ir 4,5:1.

## 3. Ienākšana bez JSON kļūdām

### Ko tas dod lietotājam
Agrāk poga "Ienākt ar Discord" atvēra baltu lapu ar tekstu `{"code":400,"msg":"Unsupported provider"}`, ja Discord ienākšana Supabase vēl nebija ieslēgta. Tagad ienākšanas lapa pirms attēlošanas pārbauda, kuri nodrošinātāji ir ieslēgti. Ieslēgtās pogas strādā. Izslēgtā poga ir redzama pelēkā krāsā ar atzīmi "drīz", un to nevar nospiest. 08.12. naktī ieslēgti ir Discord un GitHub, Google ir izslēgts.

Ja ienākšana neizdodas pēc tam, kad lietotājs jau ir aizgājis uz Discord vai GitHub, viņš nonāk lapā "Ienākšana neizdevās". Lapa vienā teikumā pasaka, kas notika, un otrā, ko darīt. Piemēram, ja lietotājs Discord logā nospieda "Atcelt", lapa raksta: "Tu atcēli ienākšanu Discord logā. Ja pārdomāji, spied Discord pogu vēlreiz." Zem teksta ir poga "Ienākt vēlreiz", kas ved atpakaļ uz ienākšanas lapu, un saite uz sākumlapu.

Pirmajā ienākšanā profils tiek izveidots no nodrošinātāja datiem. Segvārds nāk no GitHub lietotājvārda vai Discord lietotājvārda bez `#0` beigās. Google segvārda nedod, tāpēc tiek ņemts tikai pirmais vārds: "Jānis Bērziņš" kļūst par "janis". Uzvārds netiek publiskots, jo lietotāji ir nepilngadīgi. Ja vārds jau ir aizņemts, tam pievieno četras zīmes, piemēram, "janis-1a2b". Profila bilde nāk no nodrošinātāja.

### Kā tas uzbūvēts
- `lib/auth/providers.ts` nolasa `GET {SUPABASE_URL}/auth/v1/settings` un no lauka `external` paņem ieslēgtos nodrošinātājus. Atbilde tiek kešota 60 sekundes, pieprasījumam ir 3 sekunžu laika limits. Ja iestatījumus nevar nolasīt, visas pogas ir "drīz" un lapa to paskaidro.
- `app/ienakt/page.tsx` ieslēgtajiem nodrošinātājiem rāda formu ar servera darbību, izslēgtajiem pogu ar atribūtu `disabled`.
- `lib/actions/auth.ts` funkcija `signInWith` pārbauda nodrošinātāju vēlreiz serverī. Tas aizsargā arī tad, ja kāds izsauc darbību tieši. Pirms pāradresācijas tiek ierakstīta sīkdatne `vaibo_oauth` (httpOnly, 10 minūtes), lai kļūdas lapa zina, kurš nodrošinātājs bija izvēlēts.
- `app/auth/callback/route.ts` apstrādā trīs gadījumus: Supabase parametru `error`, trūkstošu `code` un neizdevušos koda apmaiņu. Visos gadījumos lietotājs nonāk `/ienakt/kluda` ar iemeslu. Nodrošinātāja kļūdas teksts netiek rādīts lietotājam un žurnālā tiek ierakstīts saīsinātā veidā.
- `app/ienakt/kluda/page.tsx` un `lib/auth/errors.ts`: 7 iemesli (atcelts, izslēgts, sākums, kods, sesija, nodrošinātājs, cits). URL parametri tiek salīdzināti ar sarakstu, tāpēc lapā nevar ievietot svešu tekstu.
- `proxy.ts`: ja Supabase redirect adrese nav atļauto sarakstā, Supabase sūta lietotāju uz Site URL (`/`) ar `?code=` vai `?error=`. Šādu pieprasījumu `proxy.ts` pārsūta uz `/auth/callback`.
- Migrācija `supabase/migrations/20261207100800_v7_new_user_names_core.sql` maina funkciju `handle_new_user`, ko izsauc trigeris uz `auth.users`. Jaunas tabulas nav.

### Kuru prasību tas izpilda
Adriana piezīme pēc prototipa apskates (`docs/BACKLOG.md` punkts 2). Tā arī atbalsta `CLAUDE.md` noteikumu, ka lietotāji ir nepilngadīgi: segvārdā nenonāk uzvārds un e-pasta adrese.

### Kā tas pārbaudīts
- `e2e/ienakt.spec.ts`, tests "ienākšanas pogas atbilst Supabase iestatījumiem": tests pats nolasa Supabase iestatījumus un pārbauda, ka katra poga ir vai nu spiežama, vai "drīz". Ieslēgtajām pogām tests pārbauda, ka Supabase atbild ar pāradresāciju (302) uz `discord.com` vai `github.com`, nevis ar JSON kļūdu.
- `e2e/ienakt.spec.ts`, tests "callback kļūdas ved uz lapu ar pogu atpakaļ": atcelta ienākšana, callback bez koda, nederīgs kods, Supabase kļūda uz sākumlapas adresi un `<script>` URL parametrā. Katrā gadījumā tiek pārbaudīts teksts un tas, ka lapā nav JSON vai nodrošinātāja kļūdas teksta.
- `supabase/test.sql` testi no 43 līdz 50 pārbauda segvārda veidošanu: GitHub ar aizņemtu vārdu, Discord ar `#0`, Google ar vārdu un uzvārdu, divi konti ar vienu Discord ID, vārds tikai no emoji, HTML segvārdā, konts tikai ar e-pastu un Discord bez lietotājvārda.
- `scripts/db-test.sh` tagad uzskata par kļūdu arī pārtrauktu transakciju. Pirms tam tests, kas apstājās pusceļā, neizdrukāja rezultātu un izskatījās zaļš.
- Drošības pārbaudi veica aģents `drosibas-audits`: atvērtas pāradresācijas nav, URL teksts netiek rādīts, sīkdatnes karogi ir pareizi, PKCE neļauj iestādīt svešu sesiju.

### Attēli
- 6. attēls. Ienākšanas lapa ar ieslēgtām Discord un GitHub pogām un izslēgtu Google pogu, 390 px (`atteli/06-ienakt-pogas-390.png`).
- 7. attēls. Tā pati lapa datorā, 1440 px (`atteli/07-ienakt-pogas-1440.png`).
- 8. attēls. Kļūdas lapa pēc atceltas Discord ienākšanas, 390 px (`atteli/08-ienakt-kluda-390.png`).
- 9. attēls. Kļūdas lapa datorā, 1440 px (`atteli/09-ienakt-kluda-1440.png`).
- 10. attēls. Ienākšanas lapa gaišajā režīmā, 390 px (`atteli/10-ienakt-pogas-390-gaisais.png`).

Aģents `dizaina-qa` izmērīja kontrastu: izslēgtās pogas teksts 7,14:1 tumšajā un 6,49:1 gaišajā režīmā, atzīme "drīz" vismaz 5,88:1.

## 4. Kļūdu un drošības cikls: dienas uzdevums, drošības galvenes, logu novietojums

### Ko tas dod lietotājam
Dienas uzdevums tagad mainās Rīgas pusnaktī. Agrāk no 00:00 līdz 02:00 lietotājs redzēja vakardienas uzdevumu, jo datubāze skaitīja dienas pēc UTC laika. Sērija vairs nenokrīt uz 1, ja lietotājs izpilda vecāku uzdevumu pēc šodienas uzdevuma.

Logi, kas iebrauc no apakšas (šodienas uzdevums, ziņošana, jauna tēma, jauns pasākums, projekta iesniegšana, balvas pasūtīšana), tagad vienmēr atveras ekrāna apakšā. Agrāk logs "Šodienas uzdevums" atvērās virs ekrāna augšmalas, un lietotājs to neredzēja. Atbildes lauks logā tagad ir tumšāks par logu un ar malu, tāpēc to var atšķirt no pogas "Iesniegt".

Poga "Izveidot grupu" atkal strādā. Vaibo+ biedri var izvēlēties Vaibo+ vākus. Septiņi caurumi datubāzes tiesībās ir aizvērti: piemēram, grupas administrators vairs nevar ierakstīt tēmu cita vārdā, un lietotājs nevar sev ielikt tēmas vērtējumu 9999.

Lietotājs drošības galvenes neredz, bet tās sargā viņa kontu. Pārlūks atsaka ielādēt svešus skriptus, ielikt Vaibo svešā lapā un sūtīt datus uz serveriem, kas nav Vaibo vai Supabase.

### Kā tas uzbūvēts
- Migrācija `supabase/migrations/20261208000000_v8_riga_day_core.sql` pievieno funkcijas `vaibo_date(laiks)` un `vaibo_today()`, kas dod datumu Europe/Riga laika joslā. Funkcija `complete_quest` atsaka nākotnes uzdevumu un vairs nepārbīda `last_quest_date` atpakaļ.
- Migrācija `supabase/migrations/20261208000100_v8_riga_day_rls.sql` pārraksta politiku `read_quests` uz `quest_date <= vaibo_today()`.
- Demo skripti `scripts/demo/seed-economy.ts` un `scripts/demo-seed.ts` uzdevumu datumus rēķina ar `vaibo_today()`.
- `lib/security-headers.ts` veido Content-Security-Policy un 5 citas drošības galvenes. `next.config.ts` tās pievieno katrai lapai. Izstrādes režīmā CSP atļauj `'unsafe-eval'` un `ws://localhost`, ko vajag Next.js karstajai pārlādei.
- `components/ui/Sheet.tsx` renderē logu `document.body` caur React portālu. Vilkšanas rokturis datorā ir paslēpts, jo logu tur aizver ar krustiņu vai Esc.
- `scripts/rls-attack.ts` un mape `scripts/attack/` (palaišana `npm run db:attack`) ar parasta lietotāja atslēgu un bez konta izmēģina 159 aizliegtas darbības un pārbauda, ka katra tiek atteikta.
- Migrācijas `20261208000200_v9_column_grants_core.sql` un `20261208000300_v9_column_grants_rls.sql` aizstāj tabulu tiesības ar kolonnu tiesībām tabulām `posts`, `clubs`, `club_members`, `daily_quests`, pārbauda grupu `rpc_register`, ierobežo `rpc_complete_quest` uz šodienas uzdevumu un dod `is_plus` lietotājam.
- `lib/actions/clubs.ts` funkcija `createClub` ievieto grupu bez `select` un nolasa to atsevišķi.
- Pilns pārbaužu saraksts ar rezultātiem ir failā `docs/dokumentacijai/drosiba.md`.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` sadaļa K (kļūdu un drošības cikls katrā trešajā ciklā): punkti "Dienas uzdevums mainās UTC pusnaktī", "`npm audit`, atslēgu meklēšana repozitorijā un git vēsturē, CSP galvenes", "Ļauni ievaddati" un "Lomu gājiens 390 un 1440 px". Klienta kartītes prasība par drošību nepilngadīgiem lietotājiem (`CLAUDE.md`).

### Kā tas pārbaudīts
- `supabase/test.sql` 51. tests: `vaibo_date` 22:30 UTC ziemā un 21:30 UTC vasarā dod nākamo dienu Rīgā.
- 52. tests: `vaibo_today()` dod to pašu datumu, ja sesijas laika josla ir UTC vai Losandželosa.
- 53. tests: rītdienas uzdevumu nevar izpildīt. 54. tests: vecs uzdevums pēc šodienas nemaina sēriju un `last_quest_date`.
- Testi 53 un 54 ar veco funkciju krīt: vecā funkcija rītdienas uzdevumu pieņēma un sēriju nometa uz 1.
- `e2e/drosiba.spec.ts`: galvenes 4 viesa lapās, 0 CSP pārkāpumu, 4 ļaunas ziņas čatā (HTML ar `onerror`, `<script>`, `javascript:` saite, emoji ar garumzīmēm) paliek teksts, dialogs neatveras, ziņa pāri 2000 zīmēm tiek nogriezta.
- Produkcijas būvē (`next start`) 5 lapas ielādētas bez neviena CSP pārkāpuma.
- `npm run db:attack`: pirms v9 7 no 158 mēģinājumiem izdevās, pēc v9 visi 159 atteikti (pievienots mēģinājums ar pagājušu uzdevumu).
- `e2e/drosiba.spec.ts` solis "jauna grupa tiek izveidota": bez labojuma `lib/actions/clubs.ts` tests krīt, ar labojumu iziet.
- `npm audit`: 0 ievainojamību. Atslēgu meklēšana failos un visā git vēsturē: 0 atradumu.
- Aģents `dizaina-qa` atrada 3 defektus logā "Šodienas uzdevums": ievadlauka kontrasts 1,19:1, jautājuma pēdējais vārds viens otrajā rindā, rokturis datorā. Visi 3 izlaboti.

### Attēli
- 11. attēls. Logs "Šodienas uzdevums" datorā, 1440 px, 08.12. 00:15 pēc Rīgas laika rāda 08.12. uzdevumu (`atteli/11-dienas-uzdevums-1440.png`).
- 12. attēls. Tas pats logs telefonā, 390 px, atveras ekrāna apakšā (`atteli/12-dienas-uzdevums-390.png`).
