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

## 5. Emoji: izvēlne, pabeigšana un reakcijas

### Ko tas dod lietotājam
Čatā, foruma atbildē un jaunā tēmā tagad var ielikt emoji. Blakus rakstīšanas laukam ir poga ar smaidiņu. Tā atver logu, kas iebrauc no ekrāna apakšas. Logā ir meklēšanas lauks, josla ar 9 kategorijām (sejas, cilvēki, dzīvnieki un daba, ēdiens, vietas, sports un spēles, lietas, simboli, karogi) un sadaļa "Nesen lietotās". Meklēt var latviski ("sirds", "uguns", "kaķis") un angliski ("fire", "cat"). Zem režģa redzams izvēlētās emoji nosaukums un īskods, piemēram `:fire:`.

Kas raksta ātri, var izmantot īskodus. Ierakstot laukā `:ug`, virs lauka parādās līdz 8 ieteikumiem. Ar bultiņām izvēlas, ar Enter vai Tab ieliek, ar Esc aizver. Ja lietotājs ieraksta pilnu kodu ar kolu abās pusēs, piemēram `:fire:`, tas uzreiz kļūst par 🔥. Laiks "12:30" un saites ieteikumus neatver.

Uz katru čata ziņu, foruma tēmu un atbildi var reaģēt ar emoji. Emoji reakcijas stāv blakus uzlīmju reakcijām, katrai ir skaits. Savas reakcijas ir apvilktas, un otrs klikšķis tās noņem. Virs čata ziņas, uzbraucot ar peli, ir 3 ātrās reakcijas (pēdējās lietotās emoji), poga emoji izvēlnei un poga uzlīmju izvēlnei. Čatā reakcijas parādās citiem uzreiz bez lapas pārlādes. Ziņa, kurā ir tikai 1 līdz 6 emoji, tiek rādīta lielāka.

Viesis publiskas grupas forumā redz reakciju skaitus, bet nevar reaģēt. Reaģēt var tikai grupas biedri.

### Kā tas uzbūvēts
- Emoji saraksts ir `lib/emoji/data.json` (1811 emoji, apmēram 214 KB, saspiests apmēram 51 KB). To uzbūvē `scripts/emoji-build.ts` no pakotnes `emojibase-data` 18.0.0, kas satur Unicode CLDR datus. Ņemtas emoji līdz Unicode 13.1. Unicode 14 emoji (piemēram, 🫡) ekrānuzņēmumos attēlojās salauztas, tāpēc tās nav iekļautas. Ādas toņu nav. Fails ielādējas pārlūkā tikai tad, kad lietotājs pirmo reizi atver izvēlni vai sāk rakstīt īskodu.
- `lib/emoji/lv.ts` satur latviešu meklēšanas vārdus 209 biežākajām emoji. Pirmais vārds ir arī ekrāna lasītāja nosaukums un latviešu īskods (`:sirds:` kļūst par ❤️).
- `lib/emoji/index.ts`: meklēšana ar punktiem (precīzs īskods 100, latviešu vārds 95, īskoda sākums 80 un tā tālāk), īskoda atpazīšana pirms kursora un `:kods:` aizstāšana pirms sūtīšanas.
- `lib/emoji/recent.ts` glabā 24 nesen lietotās emoji pārlūka `localStorage`. Serverī nekas netiek glabāts.
- Komponentes: `components/emoji/EmojiPicker.tsx` (izvēlne un logs), `components/emoji/useEmojiComplete.tsx` (pabeigšana teksta laukam ar `aria-activedescendant`), `components/emoji/EmojiReactions.tsx` (reakciju skaiti foruma tēmai un atbildei). Čata izmaiņas ir `components/chat/ChatView.tsx`.
- `components/ui/Sheet.tsx`: logu tagad var aizvilkt uz leju tikai aiz roktura un virsraksta. Agrāk vilkšana uz visa loga neļāva telefonā ritināt emoji režģi.
- Migrācija `supabase/migrations/20261208010000_v10_emoji_reactions_core.sql` izveido tabulu `emoji_reactions` (`id`, `message_id`, `post_id`, `comment_id`, `user_id`, `emoji`, `created_at`, `is_demo`). Katrai rindai ir tieši viens mērķis (CHECK ar `num_nonnulls`), un ārējās atslēgas dzēš reakcijas līdz ar ziņu, tēmu vai atbildi. CHECK atļauj tikai emoji zīmes: burtus, HTML, atstarpes un teksta virziena maiņas zīmes datubāze atsaka. Trīs unikālie indeksi neļauj vienam lietotājam likt to pašu emoji divreiz. Trigeris `check_emoji_reaction` ierobežo 30 reakcijas minūtē vienam lietotājam un 20 dažādas emoji vienam mērķim, kā arī atsaka reakciju dzēstai ziņai. Funkcija `emoji_reaction_club` atrod grupu, kurai pieder mērķis. Skats `public_emoji_reactions` dod viesim tikai skaitus publisku grupu tēmām un atbildēm, bez lietotāju ID.
- Migrācija `supabase/migrations/20261208010100_v10_emoji_reactions_rls.sql`: lasīt var tie, kas redz grupu (`can_read_club`), pievienot tikai biedrs savā vārdā, dzēst tikai savu reakciju. Labot reakciju nevar. Tabula pievienota Supabase Realtime.
- Migrācija `supabase/migrations/20261208020000_v11_emoji_hardening_core.sql` pēc drošības audita: tabula `emoji_catalog` ar 1811 atļautajām emoji (to ieraksta `scripts/emoji-catalog-sql.ts` no `lib/emoji/data.json`) un ārējā atslēga `emoji_reactions.emoji`. Tagad datubāze atsaka arī kirilicu, pilna platuma burtus un neredzamas zīmes, ko CHECK laida cauri. Tabula `emoji_reaction_log` skaita katru pievienošanu, arī tās, kas vēlāk noņemtas, tāpēc reakciju nevar likt un noņemt bezgalīgi. Pārbaudes pārceltas uz AFTER trigeri `check_emoji_reaction_after`, kas izpildās pēc RLS: nebiedrs no kļūdas teksta vairs neuzzina neko par privātas grupas saturu. `20261208020100_v11_emoji_hardening_rls.sql` funkcijai `emoji_reaction_club` atgriež grupu tikai tad, ja lietotājs to redz.
- `components/club/BodyAccent.tsx` uzliek grupas krāsu uz `body`, tāpēc logi no apakšas grupā ir grupas krāsā. Agrāk tiem vienmēr bija dzeltenā krāsa, jo tie atrodas ārpus grupas elementa.
- Telefonā peles nav, tāpēc pieskāriens čata ziņai atver darbību joslu ar ātrajām reakcijām. Reakciju pogas telefonā ir vismaz 36 px.
- Servera darbība `lib/actions/reactions.ts` (`toggleEmojiReaction`) pārbauda emoji pret `lib/emoji/catalog.ts` sarakstu, pēc tam pievieno vai noņem reakciju.
- Demo dati: `scripts/demo/seed-reactions.ts` ielika 308 reakcijas čata ziņām, 131 tēmām un 190 atbildēm. Visas ir no attiecīgās grupas biedriem un atzīmētas ar `is_demo`.
- Šajā darbā atrasta un izlabota veca kļūda: ienācis lietotājs foruma sarakstā redzēja "Te vēl klusums", lai gan tēmas bija. PostgREST atbildēja ar kļūdu PGRST201, jo tabulas `posts` un `profiles` saista divi ceļi: lauks `posts.author_id` un tabula `votes`. `lib/data/forum.ts` tagad norāda ceļu `profiles!posts_author_id_fkey`.

### Kuru prasību tas izpilda
Adriana prasība `docs/BACKLOG.md` punktā 3: izvēlne ar kategorijām, meklēšanu un nesen lietotajiem, `:nosaukums:` pabeigšana, emoji reakcijas blakus uzlīmju reakcijām čatā, forumā un komentāros. `docs/PRODUKTS.md` sadaļā "Papildinājumi 07.12. vakarā" teikts, ka emoji ir visiem lietotājiem, un `docs/DIZAINS.md` sadaļa "Jaunais saturs čatā" prasa, lai izvēlne iebrauc no apakšas.

### Kā tas pārbaudīts
- `e2e/emoji.spec.ts`, tests "emoji čatā un forumā: izvēlne, pabeigšana, reakcijas". Lietotājs ieraksta `:uguns`, ar Enter izvēlas 🔥 un nosūta ziņu. Pēc tam ieraksta `:fire:` un pārbauda, ka tas uzreiz kļūst par 🔥. Izvēlnē meklē "sirds" un nosūta ❤️. Ar izvēlni reaģē ar 🚀, noņem reakciju, reaģē vēlreiz ar ātro reakciju un pārbauda, ka reakcija paliek pēc pārlādes. Forumā reaģē uz tēmu ar 🎉 un pārbauda to pēc pārlādes.
- `lib/emoji/index.test.ts` (`npm run test:unit`, 5 testi): datu kopas kategorijas, īskoda atpazīšana (arī "12:30" un saite), meklēšana latviski un angliski, `:kods:` aizstāšana, ievietošana kursora vietā.
- `supabase/test.sql` testi no 55 līdz 71: atļautās un aizliegtās emoji (6 ļauni gadījumi), mērķu skaits, dubulta reakcija, 21. dažādā emoji, 31. reakcija minūtē, dzēsta ziņa, kaskāde, `emoji_reaction_club`, viesa skats bez privātām grupām un lietotāju ID, demo datu dzēšana, katalogs atsaka `ｆｕｃｋ` un `ЛОХ`, 31. pievienošana minūtē ar noņemšanu starpā, žurnāla tīrīšana, nebiedrs saņem tiesību kļūdu pirms trigera teksta.
- `npm run db:attack`: 23 jauni mēģinājumi (reakcija cita vārdā, uz privātas grupas ziņu, tēmu un atbildi, lasīšana bez biedrības un bez konta, emoji maiņa, `is_demo` ielikšana, `ｆｕｃｋ` kā emoji, likšana un noņemšana 31 reizi, `emoji_reaction_club` ar svešu ID). Pirms v11 4 no tiem izdevās, pēc v11 visi 182 mēģinājumi atteikti.
- Aģents `drosibas-audits` atrada 1 augstu, 1 vidēju un 4 zemus punktus. Augstais, vidējais un 3 zemie izlaboti ar v11 un kodu. Atstāts: `created_at` reakcijām paliek lasāms biedriem, jo ziņām laiks jau ir redzams un reakciju secība pēc tā ir vajadzīga.
- Aģents `dizaina-qa` atrada 9 defektus (darbību josla telefonā pārklāja vārdu, pogas 32 px, dzeltens loga rāmis zilā grupā, gandrīz neredzama aktīvā ieteikuma rinda, ieteikumi nesakrita ar lauku, dubults fokusa rāmis, angļu nosaukumi, tukša rinda, dažāda izmēra reakcijas). Visi 9 izlaboti, attēli uzņemti no jauna.

### Attēli
- 13. attēls. Čats ar emoji un uzlīmju reakcijām, 390 px (`atteli/13-emoji-reakcijas-cats-390.png`).
- 14. attēls. Tas pats čats datorā, 1440 px (`atteli/14-emoji-reakcijas-cats-1440.png`).
- 15. attēls. Ieteikumi pēc `:uguns` ierakstīšanas, 390 px (`atteli/15-emoji-pabeigsana-390.png`).
- 16. attēls. Ieteikumi datorā, 1440 px (`atteli/16-emoji-pabeigsana-1440.png`).
- 17. attēls. Emoji izvēlne telefonā, 390 px (`atteli/17-emoji-izvele-390.png`).
- 18. attēls. Emoji izvēlne datorā, 1440 px (`atteli/18-emoji-izvele-1440.png`).
- 19. attēls. Foruma tēma ar emoji reakcijām tēmai un atbildēm, 390 px (`atteli/19-emoji-forums-390.png`).
- 20. attēls. Foruma tēma datorā, 1440 px (`atteli/20-emoji-forums-1440.png`).

## 6. GIF čatā, forumā un atbildēs

### Ko tas dod lietotājam
Čatā blakus uzlīmju pogai tagad ir poga "Sūtīt GIF". Tā atver logu, kas iebrauc no ekrāna apakšas. Logā ir meklēšanas lauks un 5 kategorijas: "Populārie", "Smieklīgie", "Kods", "Kaķi" un "Reakcijas". GIF ir sakārtoti divās vai trīs kolonnās, un poga "Rādīt vēl" ielādē nākamos 24. Klikšķis uz GIF to uzreiz nosūta čatā. GIF parādās ziņā ne augstāks par 200 px un ne platāks par 320 px, citiem lietotājiem tas parādās bez lapas pārlādes.

Foruma atbildē un jaunā tēmā GIF pievieno ar pogu "Pievienot GIF". Izvēlētais GIF ir redzams zem teksta lauka ar pogu "Noņemt GIF", un tas aiziet kopā ar tekstu. Atbildi var nosūtīt arī tikai ar GIF, bez teksta. Viesis publiskas grupas forumā GIF redz, bet nevar tos pievienot.

GIF ir visiem lietotājiem, ne tikai Vaibo+. Ja lietotājs ierīcē ir ieslēdzis "samazināt kustību" (`prefers-reduced-motion`), GIF vietā redzams nekustīgs kadrs. Ja serverim nav GIPHY atslēgas, logs saka "GIF vēl nav pieslēgti.", un pārējais čats strādā kā līdz šim.

### Kā tas uzbūvēts
- GIF nāk no GIPHY API. Atslēga `GIPHY_API_KEY` glabājas tikai serverī. Pārlūks sauc maršrutu `app/api/gif/route.ts` (`GET /api/gif?q=` vai `?kategorija=`), kas strādā tikai ienākušiem lietotājiem. Serveris meklē GIPHY ar `rating=pg` un kešo atbildes 10 minūtes (`lib/giphy.ts`). Ātruma ierobežojums ir 40 meklējumi minūtē vienam lietotājam (`lib/rate-limit.ts`).
- `lib/giphy-parse.ts` pārbauda katru GIPHY ierakstu: ID drīkst saturēt tikai latīņu burtus un ciparus (5 līdz 40 zīmes), vērtējumam jābūt `g` vai `pg`, izmēriem jābūt no 1 līdz 4000 px. Nosaukumu, ko rāda kā attēla aprakstu (`alt`), nogriež līdz 140 zīmēm un attīra no vadības un teksta virziena zīmēm.
- Datubāzē glabājas tikai GIF ID. Attēla adresi vienmēr būvē `lib/gif.ts` pēc parauga `https://media.giphy.com/media/{ID}/200.webp`, tāpēc lietotājs nevar ielikt čatā svešu saiti vai attēlu. Drošības galvenē CSP (`lib/security-headers.ts`) atļauts tikai šis viens GIPHY attēlu serveris. Logā rāda vieglākus sīktēlus (`200w_d.webp`, apmēram 20 līdz 50 KB), lai 24 GIF telefonā ielādējas ātri.
- Migrācija `supabase/migrations/20261208030000_v12_gifs_core.sql` izveido tabulu `giphy_gifs` (`id`, `title`, `width`, `height`, `rating`, `created_at`). Tā ir pārbaudīto GIF saraksts. Kolonnām `messages.gif_id`, `comments.gif_id` un `posts.gif_id` ir ārējā atslēga uz šo tabulu. Ziņai tagad jābūt tekstam, uzlīmei vai GIF (`messages_has_content`), atbildei tekstam vai GIF (`comments_has_content`). Trigeris `guard_message_update` neļauj nosūtītai ziņai nomainīt GIF.
- Migrācija `supabase/migrations/20261208030100_v12_gifs_rls.sql`: tabulu `giphy_gifs` var lasīt visi, bet rakstīt tikai serveris ar servisa atslēgu. Skatiem `public_posts` un `public_comments` pievienota kolonna `gif_id`, lai viesis redz GIF publiskās grupās.
- Pirms ziņas, tēmas vai atbildes saglabāšanas servera darbības (`lib/actions/chat.ts`, `lib/actions/forum.ts`) sauc `vetGif`. Ja GIF jau ir tabulā, to lieto uzreiz. Ja nav, serveris to pieprasa no GIPHY pēc ID, pārbauda vērtējumu un ieraksta tabulā. Tikai tad ziņa tiek saglabāta ar lietotāja paša tiesībām (RLS). Tā R vērtējuma GIF nevar nokļūt čatā arī tad, ja kāds sūta pieprasījumus apejot lietotni.
- Komponentes: `components/gif/GifPicker.tsx` (izvēlne un logs), `components/gif/GifImage.tsx` (GIF ziņā ar nekustīgu kadru samazinātai kustībai), `components/gif/GifAttachment.tsx` (izvēlētais GIF formā). Čata rakstīšanas lauks pārcelts uz atsevišķu failu `components/chat/Composer.tsx`, uzlīmju režģis uz `components/chat/StickerGrid.tsx`, jo `ChatView.tsx` bija 585 rindas garš.
- Demo dati: `scripts/demo/seed-gifs.ts` (`npm run demo:gifs`) katrā no 9 demo čatiem ievieto 2 īstus GIF no GIPHY starp pēdējām ziņām, kopā 18. Tie ir atzīmēti ar `is_demo` un dzēšami ar `npm run demo:reset`.

### Kuru prasību tas izpilda
Adriana prasība `docs/BACKLOG.md` punktā 4: GIF izvēlne čatā, forumā un komentāros ar meklēšanu, populārajiem un kategorijām, GIPHY ar `rating=pg`, GIF visiem lietotājiem un vismaz 15 īsti GIF demo čatos. `docs/PRODUKTS.md` sadaļā "Papildinājumi 07.12. vakarā" teikts, ka GIF ir visiem. `docs/NAKTS_CIKLS.md` prasa GIF tikai ar `rating=pg`, jo lietotāji ir nepilngadīgi.

### Kā tas pārbaudīts
- `e2e/gif.spec.ts`, tests "GIF čatā un foruma atbildē: kategorija, meklēšana, nosūtīšana". GIPHY ir aizstāts ar maketu: pārlūka pieprasījumi uz `/api/gif` un `media.giphy.com` saņem testa datus, un testa GIF ir ierakstīti `giphy_gifs`. Tests pārbauda ziņu "GIF vēl nav pieslēgti.", kategoriju "Kods", meklēšanu, nosūtīšanu čatā, GIF pēc pārlādes un foruma atbildi tikai ar GIF.
- `lib/giphy-parse.test.ts` (`npm run test:unit`, 6 jauni testi): derīgs GIF, `r` un `pg-13` atteikti, ID ar slīpsvītru vai HTML atteikts, nosaukuma tīrīšana, dublikāti, adreses un izmēri.
- `supabase/test.sql` testi no 72 līdz 77: nederīgi ID un vērtējums `r`, neesošs GIF ziņā, ziņa tikai ar GIF, GIF maiņa nosūtītai ziņai, atbilde tikai ar GIF, `giphy_gifs` RLS.
- `npm run db:attack`: 4 jauni mēģinājumi ar parasta lietotāja atslēgu (ieraksts `giphy_gifs` ar vērtējumu `r`, esoša ieraksta maiņa, ziņa ar nepārbaudītu GIF, GIF maiņa savai ziņai). Visi 186 mēģinājumi atteikti.
- `npm run db:attack`: pēc migrācijas v12b (kolonnu tiesības pēc drošības audita) arī 186 no 186.
- Aģents `drosibas-audits`: 0 kritisku un 0 augstu punktu. 4 zemi izlaboti (ID salīdzināšana, `created_at` paslēpts, `posts.gif_url` un tēmas GIF maiņa aizliegta, neredzamās zīmes nosaukumā). Atstātie ir aprakstīti `drosiba.md` sadaļā "Cikls 5".
- Aģents `dizaina-qa`: 7 defekti. 6 izlaboti: lapa nobīdījās par 254 px, jo neredzamā etiķete "Tava atbilde" bija ārpus pozicionēta elementa, rīku pogas 40 px un 36 px kļuva par 44 px, poga "Noņemt GIF" ieguva 44 px pieskāriena laukumu, ekrānuzņēmums gaida, kamēr poga atgriežas no "Sūtu". Atstāts: kanāla nosaukums 1440 px galvenē saīsinās līdz "ča…", tas nav GIF kods.
- Aģents `tekstu-redaktors` pārrakstīja 4 tekstus, piemēram "Smieklīgi" uz "Smieklīgie", lai sakristu ar "Populārie".

### Attēli
Ekrānuzņēmumi uzņemti ar samazinātu kustību, tāpēc GIF tajos ir nekustīgs kadrs.
- 21. attēls. Demo čats ar GIF ziņām, 390 px (`atteli/21-gif-cats-390.png`).
- 22. attēls. Tas pats čats datorā, 1440 px (`atteli/22-gif-cats-1440.png`).
- 23. attēls. GIF izvēlne ar kategoriju "Kods" telefonā, 390 px (`atteli/23-gif-izvele-390.png`).
- 24. attēls. GIF izvēlne datorā, 1440 px (`atteli/24-gif-izvele-1440.png`).
- 25. attēls. Foruma atbilde ar tekstu un GIF, 390 px (`atteli/25-gif-forums-390.png`).
- 26. attēls. Foruma atbilde datorā, 1440 px (`atteli/26-gif-forums-1440.png`).

## 7. Ievaddatu noteikumi datubāzē (kļūdu un drošības cikls 6)

### Ko tas dod lietotājam
Segvārdi, grupu nosaukumi, tēmas, pasākumi, projekti un ziņojumi tagad pieņem tikai saprātīga garuma tekstu bez neredzamām zīmēm. Ja teksts neatbilst, forma pasaka latviski, kas jāizlabo. Iepriekš forma tekstu pieņēma, bet datubāze to atteica ar vispārīgu kļūdu. Globālais administrators tagad redz arī privāto grupu saturu, kā to prasa `CLAUDE.md`.

### Kā tas uzbūvēts
- Migrācija `supabase/migrations/20261208040000_v13_input_hardening_core.sql` pievieno funkcijas `vaibo_text_ok` (garums, tikai atstarpes, neredzamās un teksta virziena zīmes) un `vaibo_https_url_ok` (tikai `https://` saites līdz noteiktam garumam). Tās lieto CHECK noteikumi tabulās `profiles`, `clubs`, `channels`, `posts`, `comments`, `events`, `ships` un `reports`. `handle_new_user` atmet avatāru, kas nav `https`, un konts tiek izveidots.
- Migrācija `20261208040100_v13_input_hardening_rls.sql` sašaurina kolonnu tiesības: pārlūks raksta tikai tās kolonnas, ko lietotne sūta (piemēram, ziņojumam vairs nevar ierakstīt `created_at` vai `status`). Pasākumus izveido tikai grupas administrators savā vārdā.
- `lib/text-input.ts` atkārto datubāzes noteikumus servera darbībās, tāpēc lietotājs redz konkrētu kļūdu.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` sadaļa K: "Ļauni ievaddati: gari teksti, emoji, HTML un skriptu mēģinājumi ziņās, segvārdos, failu nosaukumos un spēļu nosaukumos" un lomu gājiens administratoram.

### Kā tas pārbaudīts
`supabase/test.sql` testi no 78 līdz 95, `npm run db:attack` 71 jauns mēģinājums (kopā 257, visi atteikti), `lib/text-input.test.ts`, `e2e/lomas.spec.ts` (viesis, biedrs, kapteinis un administrators 390 un 1440 px). Sīkāk `drosiba.md` sadaļā "Cikls 6".

## 8. Faili čatā un forumā, kods kā koda bloks

### Ko tas dod lietotājam
Čatā, foruma atbildē un jaunā tēmā var pievienot failu trīs veidos: ar saspraudes pogu, ievelkot failu laukā vai ielīmējot attēlu no starpliktuves (piemēram, ekrānuzņēmumu). Fails var būt līdz 10 MB: attēls (PNG, JPG, WebP, GIF), PDF, ZIP, JSON vai koda fails (`.py`, `.js`, `.html`, `.sql` un vēl 25 paplašinājumi). Attēls ziņā ir priekšskatījums, kas atveras pilnā izmērā. Pārējiem failiem ir kartīte ar nosaukumu, izmēru un pogu "Lejupielādēt". Kamēr fails augšupielādējas, formā redzams "Augšupielādē" un poga "Sūtīt" gaida.

Ja čatā vai forumā ielīmē vairākas koda rindas, tās pašas kļūst par koda bloku: lietotne uzmin valodu (Python, JavaScript, HTML, SQL un vēl 9), ziņā kods ir izcelts krāsās, augšā ir valodas nosaukums un poga "Kopēt". Koda bloku var uzrakstīt arī pats ar trim apostrofiem (```python).

### Kā tas uzbūvēts
- Augšupielāde notiek tieši no pārlūka uz Supabase Storage privāto spaini `attachments` (`lib/files/upload.ts`), jo Vercel servera funkcija 10 MB failu nepieņemtu. Pirms tam pārlūks attēlu pārzīmē caur `canvas` un saglabā no jauna. Tā pazūd EXIF dati, arī atrašanās vieta, kur bilde uzņemta. Pagrieziens no EXIF tiek ievērots, tāpēc bilde nestāv uz sāniem.
- Faila nosaukumu Storage izdomā serveris (`newAttachmentPath`): `{grupas id}/{lietotāja id}/{nejaušs id}.{paplašinājums}`. Storage politika `attachments_upload` ļauj rakstīt tikai savā mapē, tikai grupā, kurā lietotājs ir biedrs, ne vairāk kā 20 failus 10 minūtēs, 60 failus un 200 MB diennaktī.
- Pēc augšupielādes servera darbība `registerAttachment` (`lib/actions/files.ts`) failu nolasa ar servisa atslēgu un nosaka tipu pēc pirmajiem baitiem (`lib/files/inspect.ts`, `sniffMime`). Ja saturs neatbilst norādītajam tipam, ja attēlā vēl ir EXIF vai cits metadatu bloks, vai ja fails ir lielāks par 10 MB, fails tiek izdzēsts un lietotājs redz kļūdu. Bināram failam paplašinājums vienmēr atbilst saturam, un nosaukumā nevar būt teksta virziena zīmes (tās var noslēpt `.exe`). Tikai pēc pārbaudes serveris ieraksta rindu tabulā `attachments`.
- Migrācija `supabase/migrations/20261208050000_v14_attachments_core.sql`: tabula `attachments` (`id`, `uploader_id`, `club_id`, `path`, `file_name`, `mime_type`, `size_bytes`, `width`, `height`, `created_at`, `is_demo`) ar CHECK noteikumiem; kolonnas `attachment_id` tabulās `messages`, `comments` un `posts`; trigeris `guard_attachment_link` (failu var pievienot tikai tā augšupielādētājs, tikai savas grupas ierakstam, tikai vienreiz, un pēc nosūtīšanas to nevar nomainīt); funkcija `attachment_visible` (failu redz tas, kurš redz ierakstu). Tā pati migrācija aizliedz atjaunot izdzēstu ziņu.
- Migrācija `20261208050100_v14_attachments_rls.sql`: spainis ar 10 MB limitu un 8 atļautiem tipiem (bez HTML un SVG), Storage politikas lasīšanai un rakstīšanai, tabulas `attachments` RLS, skati `public_posts` un `public_comments` ar `attachment_id` viesiem.
- Faili tiek rādīti ar parakstītām saitēm, kas derīgas 6 stundas (`lib/files/attachment.ts`). Saiti izsniedz tikai tad, ja Storage politika ļauj lietotājam failu redzēt. Privātas grupas failu ne-biedrs nevar ne lejupielādēt, ne saņemt saiti. Izdzēstas ziņas failu redz tikai globālais administrators. Failiem, kas nav attēli, saite ir lejupielāde, tāpēc HTML fails pārlūkā neatveras kā lapa.
- Saskarne: `components/files/useFileAttach.ts` (vilkšana, ielīmēšana, izvēle), `components/files/AttachmentView.tsx` (attēls, kartīte, fails formā, vilkšanas pārklājums). Čatā jaunas citu cilvēku ziņas ar failu ienāk reāllaikā, un pārlūks pats pieprasa saiti.
- Koda bloki: `lib/code/fence.ts` (``` bloku atrašana, `looksLikeCode`, `detectLanguage`, `wrapAsFence`), `components/code/CodeBlock.tsx` (izcelšana ar `highlight.js`, ielādējas tikai tad, kad lapā ir koda bloks), `components/code/RichText.tsx` (teksts ar koda blokiem čatā, tēmā un atbildēs).
- Demo dati: `scripts/demo/seed-files.ts` (`npm run demo:files`) 9 demo čatos ieliek 9 koda failus, 7 attēlus (spēles līmenis, diagramma, termināļa logs u.c., uzzīmēti ar kodu bez ārējiem attēliem) un 9 ziņas ar koda blokiem. Visi ir atzīmēti ar `is_demo`.

### Kuru prasību tas izpilda
Adriana prasība `docs/BACKLOG.md` punktā 5: ievilkt vai ielīmēt failu čatā un forumā, līdz 10 MB, atļauto tipu saraksts, attēlu priekšskatījums, EXIF noņemšana, privāto grupu faili ar parakstītām saitēm, ielīmēts kods kā koda bloks ar valodu, izcelšanu un pogu "Kopēt". `docs/PRODUKTS.md` sadaļa "Papildinājumi 07.12. vakarā" ("Faili čatā un forumā: ievelc vai ielīmē"). `docs/NAKTS_CIKLS.md` noteikums "Attēliem noņem EXIF" un "Visam, ko lietotājs augšupielādē, ir Ziņot": fails ir ziņas, tēmas vai atbildes daļa, un tām visām ir poga "Ziņot".

### Kā tas pārbaudīts
- `e2e/faili.spec.ts`: attēls ar metadatu bloku aiziet čatā, rādās ar parakstītu Storage saiti, paliek pēc pārlādes un tiešām ielādējas; `main.py` ir kartīte ar lejupielādi; `virus.exe` tiek atteikts; ielīmēts Python kods kļūst par ```python bloku ar pogu "Kopēt".
- `lib/files/inspect.test.ts` (8 testi): tips pēc baitiem, SVG un `.exe` atteikti, EXIF atrašana JPEG, PNG un WebP, nosaukumu tīrīšana, virziena zīmes, paplašinājums pēc satura. `lib/code/fence.test.ts` (10 testi): koda bloku atrašana, koda atpazīšana, valodas minēšana.
- `supabase/test.sql` testi no 96 līdz 100: nepareizs ceļš, nosaukums, SVG, 11 MB fails, sveša mape; svešs fails ziņā, fails no citas grupas, viens fails divreiz; faila maiņa pēc nosūtīšanas; kurš redz failu (augšupielādētājs, biedrs, ne-biedrs, viesis, administrators, izdzēsta ziņa); izdzēstas ziņas atjaunošana.
- `npm run db:attack`: 14 jauni mēģinājumi Supabase mākonī (lejupielāde, saite un saraksts no privātas grupas, faila rinda, augšupielāde svešā grupā un mapē, HTML un SVG, ceļš ar `..`, tieša faila rinda, sveša faila piesaiste, sveša faila dzēšana). Visi 273 mēģinājumi atteikti.
- Aģents `drosibas-audits`: 0 kritisku, 2 augsti un 4 vidēji. Izlaboti abi augstie (izdzēstas ziņas atjaunošana, diennakts limits) un 3 vidējie (paplašinājums pēc satura, nepārbaudīta faila lasīšana tikai 15 minūtes, atkārtota reģistrācija vairs neizdzēš failu). Atstātais ir `drosiba.md` sadaļā "Cikls 7".
- Aģents `tekstu-redaktors` pārrakstīja 16 tekstus, piemēram "Palaid, lai pievienotu failu" uz "Atlaid šeit, lai pievienotu failu līdz 10 MB".

### Attēli
- 27. attēls. Demo čats ar attēlu un GIF telefonā, 390 px (`atteli/27-faili-cats-390.png`).
- 28. attēls. Tas pats čats datorā ar spēles līmeņa attēlu un JavaScript koda bloku, 1440 px (`atteli/28-faili-cats-1440.png`).
- 29. attēls. Python koda bloks ar valodu un pogu "Kopēt" telefonā, 390 px (`atteli/29-koda-bloks-390.png`).
- 30. attēls. Koda bloks datorā, 1440 px (`atteli/30-koda-bloks-1440.png`).
- 31. attēls. Pievienots fails formā pirms nosūtīšanas un saspraudes poga, 390 px (`atteli/31-fails-forma-390.png`).
- 32. attēls. Tas pats datorā, 1440 px (`atteli/32-fails-forma-1440.png`).

## 9. Profila bilde

### Ko tas dod lietotājam
Savā profilā lietotājs uzklikšķina uz avatāra (tam stūrī ir kameras zīme) vai ievelk uz tā bildi no datora. Atveras logs "Profila bilde". Tajā var ievilkt vai izvēlēties JPG, PNG, WebP vai GIF bildi līdz 15 MB. Pēc tam bildi apgriež: kvadrāta logā ar apļa masku bildi var vilkt ar peli vai pirkstu, tuvināt ar slīdni, pogām, peles ritenīti vai taustiņiem + un -, bultiņas to pārvieto. Poga "Saglabāt bildi" saglabā apgriezto daļu 512 x 512 pikseļu izmērā. Jaunā bilde uzreiz parādās profilā, čatā pie visām savām ziņām, biedru sarakstā un forumā, arī citās atvērtās Vaibo cilnēs, bez lapas pārlādes.

Tajā pašā logā var izvēlēties kādu no savām uzlīmēm kā avatāru, bez augšupielādes. Uzlīme tiek rādīta uz pelēka apļa. Poga "Noņemt bildi" atgriež segvārda pirmo burtu.

### Kā tas uzbūvēts
- Pārlūks bildi atver ar `createImageBitmap` (ievērojot telefona foto pagriezienu), apgriež un pārzīmē caur `canvas` uz 512 x 512 (`lib/avatar/encode.ts`). Tā pazūd EXIF dati, arī atrašanās vieta. Saglabā WebP formātā, ja pārlūks to prot, citādi JPEG, un samazina kvalitāti, līdz bilde ir zem 2 MB. Apgriešanas aprēķini ir `lib/avatar/rules.ts` (`centerCrop`, `clampCrop`, `zoomCrop`, `sourceRect`): bilde vienmēr pārklāj visu logu, un tuvinot loga centrs paliek uz tā paša bildes punkta.
- Saskarne: `components/avatar/AvatarEditor.tsx` (poga uz avatāra, logs, uzlīmju izvēle, noņemšana) un `components/avatar/AvatarCropper.tsx` (apgriešanas logs ar peli, pirkstu un tastatūru).
- Maršruts `POST /api/avatar` (`app/api/avatar/route.ts`) pieņem bildes baitus. Tas pārbauda, ka pieprasījums nāk no pašas lapas (`Origin`), ka lietotājs ir ienācis, ka bilde nav lielāka par 2 MB (arī bez `Content-Length`), ka tips pēc pirmajiem baitiem ir WebP, JPEG vai PNG, ka nav metadatu bloku un ka bilde ir kvadrāts no 64 līdz 1024 pikseļiem (izmērs nolasīts no galvenes ar `imageSize`). Ierobežojums: 10 bildes 10 minūtēs. Tad serveris ar servisa atslēgu ieraksta bildi Storage spainī `avatars` ceļā `{lietotāja id}/{nejaušs id}.webp`, ieraksta adresi `profiles.avatar_url` un izdzēš lietotāja iepriekšējo augšupielādēto bildi (`lib/avatar/server.ts`).
- Servera darbības `setStickerAvatar` un `removeAvatar` (`lib/actions/avatar.ts`), 20 maiņas 10 minūtēs.
- Migrācija `supabase/migrations/20261208060000_v15_avatars_core.sql`: noteikums `profiles_avatar_url_https` pieņem tikai `https` saiti vai uzlīmes ceļu `/stickers/<nosaukums>.svg`; funkcija `set_sticker_avatar` pārbauda, ka uzlīme pieder lietotājam (rinda `user_stickers` tiek bloķēta ar `for share`).
- Migrācija `20261208060100_v15_avatars_rls.sql`: publisks spainis `avatars` ar 2 MB limitu un tikai WebP, JPEG un PNG tipiem. Lietotājiem nav nevienas rakstīšanas politikas, raksta tikai serveris. Funkcija `rpc_set_sticker_avatar` ienākušiem lietotājiem.
- Uzreiz visur: `lib/avatar/store.ts` glabā jauno adresi pārlūkā un ar `BroadcastChannel` paziņo citām cilnēm. Komponente `components/ui/Avatar.tsx` ar `userId` rāda šo adresi servera dotās vietā. Čats, biedru saraksts, forums un profils padod `userId`.
- Metadatu pārbaude (`lib/files/inspect.ts`, `hasExif`) tagad ir atļauto bloku saraksts: JPEG pieņem tikai JFIF, ICC un Adobe blokus, PNG un WebP tikai attēla un krāsu blokus. Tas attiecas arī uz failiem čatā.
- Demo dati: `scripts/demo/seed-avatars.ts` (`npm run demo:avatars`, arī `demo:seed` beigās) 20 demo lietotājiem uzliek vienu no viņu uzlīmēm kā avatāru. Izdomātu cilvēku foto netiek likti.

### Kuru prasību tas izpilda
Adriana prasība `docs/BACKLOG.md` punktā 6: ievelk attēlu, apgriež ar tuvinājumu, saglabā, redzama uzreiz visur, līdz 2 MB, pārkodēta bez EXIF, uzlīmes avatārs paliek kā izvēle bez augšupielādes. `docs/NAKTS_CIKLS.md` noteikumi "Attēliem noņem EXIF" un "Jaunai tabulai un Storage mapei uzreiz RLS". Profila bilde ir redzama profilā, kuram ir poga "Ziņot".

### Kā tas pārbaudīts
- `e2e/avatars.spec.ts`: lietotājs nosūta ziņu čatā, otrā cilnē ievelk 600 x 400 bildi uz avatāra, tuvina un saglabā. Profilā bilde ir no spaiņa `avatars` un ir 512 x 512. Čata cilnē bilde nomainās bez pārlādes. Pēc tam uzlīme kļūst par avatāru arī čatā. Serveris atsaka pieprasījumu bez `Origin` (403) un failu, kas nav bilde (415).
- `lib/avatar/rules.test.ts` (7 testi): sava faila ceļš, uzlīmes ceļš, apgriešana, tuvināšana, izmērs no PNG, JPEG un WebP galvenes, kvadrāta noteikums. `lib/files/inspect.test.ts` jauns tests: IPTC, komentāri, `tIME` un animācija tiek atteikti, ICC un `sRGB` pieņemti.
- `supabase/test.sql` testi 101 un 102: `https` un uzlīmes ceļš der, `http`, `javascript:`, ceļš ar `..` un ar vaicājumu neder; sava uzlīme kļūst par avatāru, sveša un neesoša tiek atteikta.
- `npm run db:attack`: 9 jauni mēģinājumi (augšupielāde savā un svešā mapē, SVG ar skriptu, svešas bildes dzēšana, `avatar_url` maiņa sev un citam, sveša uzlīme, `set_sticker_avatar` citam, viesis). Visi 284 mēģinājumi atteikti.
- Aģents `drosibas-audits`: 0 kritisku, 0 augstu, 3 vidēji un 3 zemi. Izlaboti visi 3 vidējie un 2 zemie. Atstātais ir `drosiba.md` sadaļā "Cikls 17".
- Aģents `tekstu-redaktors` pārrakstīja 14 tekstus. Aģents `dizaina-qa` atrada 9 defektus, izlaboti 8. Gaišā režīma ekrānuzņēmumu nav.

### Attēli
- 33. attēls. Logs "Profila bilde" telefonā: bildes izvēle un savas uzlīmes, 390 px (`atteli/33-avatars-izvele-390.png`).
- 34. attēls. Tas pats datorā, 1440 px (`atteli/34-avatars-izvele-1440.png`).
- 35. attēls. Bildes apgriešana ar apļa masku un tuvinājuma slīdni telefonā, 390 px (`atteli/35-avatars-apgriesana-390.png`).
- 36. attēls. Apgriešana datorā, 1440 px (`atteli/36-avatars-apgriesana-1440.png`).
- 37. attēls. Čats pēc saglabāšanas: jaunā bilde pie savas ziņas, 390 px (`atteli/37-avatars-cats-390.png`).
- 38. attēls. Čats datorā ar jauno bildi un demo lietotāju uzlīmju avatāriem biedru sarakstā, 1440 px (`atteli/38-avatars-cats-1440.png`).

## 10. Storage tīrīšana un ātruma limits Stack Overflow meklēšanai (kļūdu un drošības cikls 18)

### Ko tas dod lietotājam
Lietotājs tīrīšanu neredz. Tā sargā viņa datus: fails, ko viņš pievienoja ziņai, bet ziņu nenosūtīja, pēc 24 stundām tiek izdzēsts no glabātuves. Fails no izdzēstas ziņas tiek izdzēsts pēc 30 dienām. Pēc grupas vai konta dzēšanas to faili un profila bildes vairs nepaliek glabātuvē. Pirms tam šie faili palika Supabase Storage uz visiem laikiem, lai gan lietotnē tie vairs nebija redzami.

Stack Overflow meklēšana čatā (`/so`) tagad atļauj 20 meklējumus minūtē vienam lietotājam. Ja to pārsniedz, meklēšanas logā ir teksts "Pārāk daudz meklējumu. Pagaidi minūti.". Stack Exchange bez atslēgas dod 300 pieprasījumu dienā visai Vaibo, tāpēc viens lietotājs vairs nevar tos iztērēt citiem.

### Kā tas uzbūvēts
- Migrācija `supabase/migrations/20261208070000_v16_storage_gc_core.sql`:
  - `attachment_gc_reason` nosaka, vai faila rindu drīkst dzēst. Iemesls `unlinked`: fails 24 stundas nav pievienots nevienai ziņai, atbildei vai tēmai (`attachment_in_use`). Iemesls `deleted_message`: ziņa ar failu izdzēsta pirms vismaz 30 dienām, un par to nav atvērta ziņojuma (`reports.status = 'open'`). Kamēr ziņojums ir atvērts, globālais administrators failu var apskatīt.
  - `attachments_gc_candidates` parāda sarakstu un neko nemaina.
  - `attachments_gc_delete` katru rindu aizslēdz ar `for update`, pārbauda vēlreiz un tikai tad izdzēš. Ja ziņa ar šo failu tika nosūtīta, kamēr tīrīšana gaidīja, fails paliek. Funkcija atsaka vecumu zem 24 stundām un 30 dienām, tāpēc to nevar palaist tā, ka tiek dzēsta tikko augšupielādēta bilde. Atgriež izdzēsto rindu ceļus.
- Migrācija `20261208070100_v16_storage_gc_rls.sql` (tikai Supabase): `storage_gc_orphans` atrod objektus spainī `attachments`, kuriem nav rindas, un objektus spainī `avatars`, kuru adrese nav nevienā `profiles.avatar_url`. Visas četras funkcijas var saukt tikai `service_role`, ne pārlūks un ne viesis.
- `lib/storage/gc-plan.ts`: funkcija `planGc` apvieno abus sarakstus, katru objektu ņem vienreiz, dala pa 100 un neaiztiek citus spaiņus.
- `scripts/storage-gc.ts` (`npm run storage:gc`): bez karoga tikai parāda skaitus. Ar `--apply` vispirms sauc `attachments_gc_delete` un tad caur Storage API dzēš tikai izdzēsto rindu objektus un objektus bez atsauces. Ja rindu dzēšana neizdodas, objektus neaiztiek. Žurnālā ir tikai skaiti.
- `.github/workflows/storage-gc.yml`: palaiž `--apply` katru nakti 02:45 UTC. Darbība ir izslēgta, līdz repozitorijā ir mainīgais `STORAGE_GC_ENABLED`.
- 24 stundas ir izvēlētas augšupielādes limita dēļ: limits skaita objektus 10 minūtēs un diennaktī. Ja tīrīšana dzēstu ātrāk, lietotājs varētu augšupielādēt vairāk.
- `app/api/so/route.ts`: ātruma ierobežotājs `createRateLimiter(20, 60 s)` un 8 sekunžu taimauts pieprasījumam uz Stack Exchange.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` sadaļa K (kļūdu un drošības cikls, katrs trešais cikls). Tīrīšana bija atstāta kā nākamais solis 7. un 17. ciklā (`drosiba.md`). Klienta kartītes prasība par rezerves kopijām un datu glabāšanu, kā arī `CLAUDE.md` noteikums, ka lietotāji ir nepilngadīgi un viņu dati netiek glabāti bez vajadzības. Ātruma limits `/api/so` bija atstāts kā zems audita punkts kopš pirmās nakts (`PROGRESS.md`, "Lēmumi").

### Kā tas pārbaudīts
- `supabase/test.sql` tests 103: vecs melnraksts un pirms 31 dienas izdzēstas ziņas fails ir sarakstā. Svaigs melnraksts, nosūtīts fails un vakar izdzēstas ziņas fails sarakstā nav. Pēc faila rindas dzēšanas ziņa paliek izdzēsta.
- Tests 104: `attachments_gc_delete` izdzēš vecu melnrakstu un atgriež tā ceļu. Ziņas ar atvērtu ziņojumu fails paliek, pēc ziņojuma atrisināšanas tas tiek dzēsts. Vecums 1 stunda vai 1 diena tiek atteikts.
- `lib/storage/gc-plan.test.ts` (5 testi): rinda un objekts, viens objekts abos sarakstos, svešs spainis, dalīšana pa 100, tukša ievade.
- `npm run db:attack`: 7 jauni mēģinājumi (parasts lietotājs sauc visas 4 funkcijas, viesis 3). Visi 291 mēģinājumi atteikti.
- Pārbaude Supabase: divi īsti objekti bez atsauces (viens katrā spainī) bija sarakstā ar vecumu 0 un nebija ar 24 stundām. Pēc dzēšanas saraksts bija tukšs. `npm run storage:gc -- --apply` mākonī: 0 rindu un 0 objektu, jo visi faili ir jaunāki par 24 stundām.
- Aģents `drosibas-audits`: 0 kritisku, 0 augstu, 3 vidēji, 3 zemi. Visi vidējie izlaboti (pārbaude pirms dzēšanas ar slēdzeni, objektus dzēš tikai izdzēstām rindām, ziņotu failu nedzēš). Izlaboti 2 zemie (`pg_temp` pēdējais `search_path`, `persist-credentials: false`).

### Attēli
Saskarne nemainījās, tāpēc jaunu ekrānuzņēmumu nav. Limita teksts parādās tajā pašā Stack Overflow meklēšanas logā, kur jau bija kļūdas teksts.

## 11. Vaibo+ lapa kā garš ritināms stāsts

### Ko tas dod lietotājam
Lapa `/vaibo-plus` vairs nav viena kartīte ar sarakstu. Tā ir gara lapa, kuru ritina no augšas uz leju, un katru Vaibo+ priekšrocību var izmēģināt pirms pirkšanas. Augšā ir sadaļu josla ar piecām saitēm: Sākums, Jaunumi, Labākais, Plāns un Salīdzini. Kad lietotājs ritina, pasvītra pārslīd uz to sadaļu, kurā viņš atrodas. Telefonā josla ir platāka par ekrānu, tāpēc aktīvā saite pati pabīdās redzamā vietā.

Lapas apakšā visu laiku ir josla ar pogām "Ieslēgt" un "Uzdāvināt". Abas ved uz plāna sadaļu. Ja lietotājam Vaibo+ jau ir, pirmā poga saucas "Pagarināt".

Lapā ir 9 priekšskatījumi, kurus var pataustīt:
1. Profila kartīte: lietotāja paša vāks un ziņa čatā, pārslēdzot "Bez Vaibo+" un "Ar Vaibo+".
2. Holo uzlīme: uzlīmi var vilkt, un krāsu atspīdums seko kustībai.
3. Kustīgs avatārs: pieskaroties avatārs pakustas (atzīmēts "Drīz").
4. Vārda krāsa čatā: trīs ziņas, lietotāja vārds izceltā krāsā.
5. Vāka fons: 7 krāsas, ogle un plūme ir tikai ar Vaibo+.
6. Pasākumi 24 h agrāk: slīdnis maina laiku līdz atvēršanai, un redzams, kad poga "Pieteikties" atveras Vaibo+ biedram un kad pārējiem.
7. Izloze: poga "Piedalīties" rāda, ka bez Vaibo+ ir 1 biļete, ar Vaibo+ 2.
8. Faili čatā: slīdnis maina faila izmēru, un redzams, vai fails iet ar 10 MB un 50 MB limitu (atzīmēts "Drīz").
9. Spēļu vietas: poga "Publicēt spēli" aizpilda 3 vai 10 vietas (atzīmēts "Drīz").

Plāna sadaļā ir divas kartītes: mēneša abonements par 2,99 € un gads par 24,99 € (10,89 € lētāk nekā 12 mēneši pa vienam). Zem tām ir dāvana draugam uz 1, 3 vai 12 mēnešiem. Salīdzinājuma tabulā ir 11 rindas "Bez" un "Ar Vaibo+". Lapa beidzas ar vienu teikumu.

### Kā tas uzbūvēts
- `lib/plus/perks.ts`: viena vieta ar Vaibo+ robežām (10 un 50 MB, 3 un 10 spēles, 24 h, 2 biļetes), salīdzinājuma tabulas rindām un funkcijām `fileFits`, `canRegister`, `ticketsFor` un `yearlySavingCents`. Rindas, kas kodā vēl nestrādā, ir ar `ready: false`, un tabula tām rāda "drīz".
- `app/(app)/vaibo-plus/page.tsx`: lapa ar sadaļām. Dati nāk no tām pašām funkcijām kā iepriekš (`getMe`, `getCover`, `getAllStickers`). Jaunu tabulu, maršrutu vai datubāzes funkciju nav.
- `components/plus/story/`: `SectionNav.tsx` (sadaļu josla ar `IntersectionObserver`, pasvītra pārslīd ar `motion` `layoutId`), `StickyBar.tsx` (lipīgā josla), `PerkCard.tsx` (liela vienkrāsaina kartīte), `CompareTable.tsx` (tabula), `PlusToggle.tsx` (slēdzis "Bez" un "Ar Vaibo+", ko lieto visi priekšskatījumi).
- `components/plus/previews/`: 8 jauni priekšskatījumi, katrs savā failā. Esošais `PlusPreview.tsx` ir pirmais.
- `components/plus/PlusCheckout.tsx`: mēneša un gada kartītes un dāvana. Gada plāns ir tas pats 12 mēnešu dāvanas kods, ko pircējs paņem pats (`rpc_redeem_gift` to atļauj). Tāpēc Stripe nav vajadzīga jauna cena. Viesim pogu vietā ir "Ienākt".
- Kustība atbild uz darbību (pārslēgšana, pieskāriens, slīdnis). `prefers-reduced-motion` apstrādā `MotionConfig` saknē.

### Kuru prasību tas izpilda
Adriana prasība `docs/BACKLOG.md` punktā 7 un `docs/DIZAINS.md` sadaļa "Vaibo+ lapa": sadaļu josla ar aktīvās sadaļas pasvītru, ievads ar pogām "Ieslēgt" un "Uzdāvināt", lielas kartītes ar dzīvu priekšskatījumu, plāns ar mēneša un gada cenu, salīdzinājuma tabula, noslēgums un lipīga josla apakšā. Klienta prasība "Maksas abonements" (`docs/PRODUKTS.md`): Vaibo+ lapa, kur redzi savu profilu pirms un pēc, un to var uzdāvināt draugam. No Discord Nitro lapas ņemta tikai uzbūve. Zīmējumi, nosaukumi un teksti ir savi.

Trīs priekšrocības (kustīgs avatārs, faili līdz 50 MB, 10 spēļu vietas) kodā vēl nestrādā. Lapa tās rāda ar zīmi "Drīz", jo publiskajās lapās nedrīkst solīt to, kā nav.

### Kā tas pārbaudīts
- `e2e/vaibo-plus.spec.ts` (2 testi, 390 un 1440 px): viesis atver lapu, redz 5 sadaļu saites un lipīgo joslu, pataustīt visus 9 priekšskatījumus un pārbauda rezultātu (piemēram, 10 h līdz atvēršanai: Vaibo+ var pieteikties, pārējie ne; 2 dalības: 2 un 4 biļetes; 30 MB: bez Vaibo+ par lielu). Saite "Plāns" aizved uz cenām, "Salīdzini" pasvītro pareizo sadaļu, tabulā ir 12 rindas ar galveni, lapa nav platāka par ekrānu.
- `lib/plus/perks.test.ts` (5 testi): faila limits, pieteikšanās laiks, biļešu skaits, gada ietaupījums un tas, ka tabulā Vaibo+ nevienā rindā nav sliktāks.
- Datubāze un piekļuve datiem nemainījās, tāpēc `db:test` un `drosibas-audits` šim punktam nevajag.
- Aģents `dizaina-qa` atrada 8 defektus, visi 8 izlaboti. Sadaļu josla un lipīgā josla tagad ir ar necaurspīdīgu fonu: caur stiklu kartīšu krāsas izplūda kā pāreja, un pelēkās saites uz dzeltenā fona bija 3,0:1. Lipīgā josla parādās tikai tad, kad ievada pogas ir aizritinātas. Paziņojums par nepieslēgtu Stripe ir pirms cenām. Zīme "Drīz" ir rindā ar virsrakstu, un izlozē ir rakstīts "biļetes". Aģents `tekstu-redaktors` pārrakstīja 12 tekstus 7 failos.
- `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 51 no 51, `npm run test:e2e` 17 no 17.

### Attēli
- 39. attēls. Vaibo+ lapas sākums telefonā: sadaļu josla, virsraksts, pogas "Ieslēgt" un "Uzdāvināt", profila priekšskatījums, 390 px (`atteli/39-vaiboplus-sakums-390.png`).
- 40. attēls. Tas pats datorā, 1440 px (`atteli/40-vaiboplus-sakums-1440.png`).
- 41. attēls. Sadaļa "Kas jauns Vaibo+": holo uzlīme un kustīgs avatārs ar zīmi "Drīz", lipīgā josla apakšā, 1440 px (`atteli/41-vaiboplus-jaunumi-1440.png`).
- 42. attēls. Izlozes priekšskatījums telefonā, 390 px (`atteli/42-vaiboplus-izloze-390.png`).
- 43. attēls. Vārda krāsa čatā un vāka fona izvēle datorā, 1440 px (`atteli/43-vaiboplus-varda-krasa-1440.png`).
- 44. attēls. Plāns telefonā: paziņojums par Stripe un mēneša cena, 390 px (`atteli/44-vaiboplus-plans-390.png`).
- 45. attēls. Salīdzinājuma tabula telefonā, 390 px (`atteli/45-vaiboplus-salidzini-390.png`).

## 12. Grupu josla kā Discord: secība un mapes

### Ko tas dod lietotājam
Kreisajā joslā lietotājs ar peli velk savas grupas un noliek tās vajadzīgajā secībā. Kamēr grupu velk, starp ikonām parādās balta svītra, kas rāda, kur grupa nonāks. Ja grupu uzvelk uz citas grupas vidus, ap mērķi parādās rāmis, un pēc atlaišanas abas grupas nonāk vienā mapē. Mape sākumā saucas "Jaunā mape" un ir pirmās grupas krāsā. Atvērta mape ir pelēka kapsula ar mapes zīmi augšā un grupām zem tās, aizvērta mape ir viens kvadrāts ar līdz 4 krāsainiem laukumiem, kā Discord. Ar klikšķi mapi atver un aizver.

Ar labo peles pogu uz grupas vai mapes atveras logs "Grupu secība joslā". Tajā mapei maina nosaukumu un vienu no 5 krāsām, grupas pārceļ augšup vai lejup, liek mapē, izņem no mapes un mapi izjauc. Tas pats logs ir tastatūras ceļš: joslā pēc pēdējās grupas ir poga "Kārtot grupas", kas parādās tikai ar Tab fokusu. Uz grupas joslā Alt un bultiņa augšup vai lejup pārceļ to par vienu vietu, un ekrāna lasītājs pasaka jauno vietu, piemēram, "Python pirmie soļi: 2. vieta no 4.". Telefonā sarakstā "Grupas un kanāli" ir tā pati secība un mapes, mapi var atvērt un aizvērt, un apakšā ir poga "Kārtot grupas".

Secība saglabājas lietotājam datubāzē. Pēc pārlādes vai citā datorā josla izskatās tāpat. Jaunas grupas nonāk beigās, pamestās pazūd, un mape, kurā palikusi viena grupa, izjūk.

### Kā tas uzbūvēts
- Tabula `rail_layouts` (migrācija v17): `user_id` (primārā atslēga, dzēšas kopā ar profilu), `layout` (jsonb) un `updated_at`. Forma: `{"v":1,"items":[{"t":"club","id":...},{"t":"folder","id":"f_...","name":...,"color":...,"open":...,"clubs":[...]}]}`. CHECK `vaibo_rail_layout_ok` pieļauj līdz 200 vienībām, mapē no 2 līdz 100 grupām, nosaukumu no 1 līdz 32 zīmēm, krāsu tikai no komplekta, katru grupu un mapi vienu reizi un līdz 16 384 baitiem.
- Rakstīšana tikai caur `rpc_save_rail_layout(p_layout)`, kas saglabā `auth.uid()` rindu. RLS ļauj lasīt tikai savu rindu, tiešas `insert`, `update` un `delete` tiesības nav nevienam lietotājam. Migrācija v17b pēc drošības audita pievieno `pg_temp` meklēšanas ceļa beigās un atņem palīgfunkcijām izpildes tiesības.
- `lib/rail/layout.ts`: tīras funkcijas bez blakusefektiem. `normalize` saskaņo saglabāto secību ar grupām, kurās lietotājs ir. `move` pārvieto grupu vai mapi (pirms, pēc, iekšā). `step` ir tastatūras solis. Pārējās ir `updateFolder`, `ungroup`, `takeOut` un `parseLayout` (zod, tie paši noteikumi kā datubāzē).
- `lib/actions/rail.ts` (servera darbība `saveRailLayout`) un `lib/data/rail.ts` (lasīšana). `app/(app)/layout.tsx` nolasa secību reizē ar grupām un nodod to datora joslai un telefona sarakstam.
- `components/shell/rail/`: `ClubRail.tsx` (josla, Alt un bultiņas, paziņojumi ekrāna lasītājam), `useRailDrag.ts` (vilkšana ar `pointer` notikumiem, svītra un rāmis), `RailFolderItem.tsx` (mape), `RailOrganizer.tsx` (logs), `MobileRail.tsx` (telefona saraksts), `useRailLayout.ts` (secība uzreiz redzama, serverī saglabāta pēc 400 ms, aizverot cilni nosūtīta uzreiz).
- Grupas pārslīd uz jauno vietu ar `motion` `layout`. Ja ieslēgts `prefers-reduced-motion`, tās pārlec uzreiz.
- `components/ui/Sheet.tsx`: logs tagad paņem fokusu, Tab paliek logā, un pēc aizvēršanas fokuss atgriežas uz pogu. Tas uzlabo visus logus lietotnē.

### Kuru prasību tas izpilda
Adriana prasība `docs/BACKLOG.md` punktā 8: velk grupu, lai pārkārtotu, uzvelk vienu uz otras un rodas mape ar nosaukumu un krāsu, mapi var atvērt un aizvērt, secība saglabājas lietotājam, ir arī tastatūras ceļš. `docs/PRODUKTS.md`: lietotne izskatās un uzvedas kā Discord, grupu josla kreisajā malā. Izkārtojums nav mainīts, josla tikai papildināta.

### Kā tas pārbaudīts
- `e2e/grupu-josla.spec.ts`: jauns lietotājs pievienojas 3 grupām, trešo grupu velk virs pirmās, pirmo uzvelk uz trešās (rodas mape "Jaunā mape" ar 2 grupām), ar labo klikšķi maina nosaukumu uz "Skola" un krāsu uz "Plūme", aizver mapi, ar Alt un bultiņu pārceļ grupu pāri mapei, pārlādē lapu un redz to pašu secību, aizvērtu mapi, nosaukumu un krāsu, tad izvelk grupu no mapes, un mape izjūk.
- `lib/rail/layout.test.ts` (13 testi): jaunas un pamestas grupas, pārvietošana, mapes izveide un izjukšana, mape nevar būt mapē, tastatūras solis, nosaukuma tīrīšana, dublikāti, lielie burti un neredzamās zīmes tiek atteikti.
- `supabase/test.sql` testi 105 līdz 109: derīgas formas, 16 dažādi atteikumi ar precīzu kļūdas tekstu, saglabāšana un pārrakstīšana, dzēšana kopā ar demo profilu, RLS ar `anon` un `authenticated` lomām.
- `npm run db:attack` 10 jauni uzbrukumi (`scripts/attack/cases-rail.ts`): cita lietotāja secības lasīšana, tieša rakstīšana, `rpc` bez konta. Visi 301 atteikti.
- Aģents `drosibas-audits`: 0 kritisku, augstu un vidēju, 6 zemi (visi izlaboti ar v17b, `lib/rail/layout.ts` un 400 ms aizturi). Aģents `tekstu-redaktors` pārrakstīja 12 tekstus. Aģents `dizaina-qa` atrada 14 defektus, 14 izlaboti (piemēram, loga fokuss, mapes zīmes kontrasts gaišajā režīmā, nesalasāmi 6 px iniciāļi aizvērtā mapē, vilktā ikona aizsedza svītru, telefonā nevarēja kārtot).
- `npm run build` bez kļūdām, `npm run lint` 0, `npm run test:unit` 64 no 64, `npm run test:e2e` 18 no 18, `npm run db:test` 0 kļūdu.

### Attēli
- 46. attēls. Grupu velk uz citas grupas: ap mērķi ir rāmis, rodas mape, 1440 px (`atteli/46-grupu-josla-velk-mape-1440.png`).
- 47. attēls. Grupu velk virs pirmās grupas: balta svītra rāda jauno vietu, 1440 px (`atteli/47-grupu-josla-velk-svitra-1440.png`).
- 48. attēls. Atvērta mape ar 3 grupām joslā, 1440 px (`atteli/48-grupu-josla-mape-atverta-1440.png`).
- 49. attēls. Aizvērta mape ar 3 krāsu laukumiem, 1440 px (`atteli/49-grupu-josla-mape-aizverta-1440.png`).
- 50. attēls. Logs "Grupu secība joslā" ar mapes nosaukumu, krāsām un grupu pogām, 1440 px (`atteli/50-grupu-josla-logs-1440.png`).
- 51. attēls. Atvērta mape gaišajā režīmā, 1440 px (`atteli/51-grupu-josla-gaisais-1440.png`).
- 52. attēls. Telefona saraksts ar mapi un pogu "Kārtot grupas", 390 px (`atteli/52-grupu-josla-telefons-390.png`).
- 53. attēls. Logs "Grupu secība joslā" telefonā, 390 px (`atteli/53-grupu-josla-telefons-logs-390.png`).

## 13. Tēmu un atbilžu dzēšana un ziņojumu izskatīšana

### Ko tas dod lietotājam
Foruma tēmā pie savas tēmas un savas atbildes lietotājs redz pogu ar miskastes zīmi. Tā atver logu "Dzēst tēmu?" vai "Dzēst atbildi?" ar pogām "Dzēst tēmu" vai "Dzēst atbildi" un "Atcelt". Pēc tēmas dzēšanas lietotājs nonāk foruma sarakstā, un tēmas tur vairs nav. Grupas kapteinis to pašu pogu redz pie visām tēmām un atbildēm savā grupā, globālais administrators visās grupās. Kapteinim un administratoram logā ir papildu teikums: "Tas pazudīs arī autoram. Administratori to redzēs, ja par to ir ziņojums."

Administrēšanas lapā `/admin` katram ziņojumam par čata ziņu, tēmu vai atbildi ir poga "Dzēst ziņu", "Dzēst tēmu" vai "Dzēst atbildi". Pēc tās parādās "Jā, dzēst tēmu" un "Atcelt", tāpat kā forumā prasa apstiprinājumu. Dzēšana aizver visus ziņojumus par to pašu ierakstu. Ja saturu jau izdzēsa autors vai kapteinis, ziņojuma rindā ir "saturs jau izdzēsts" un poga "Aizvērt ziņojumu". Ziņojumam par profilu vai projektu ir "Aizvērt ziņojumu", jo tos labo to pašu lapās. "Noraidīt ziņojumu" aizver ziņojumu bez izmaiņām.

Izdzēsts ieraksts paliek datubāzē. To neredz biedri un viesi, bet globālais administrators to var izskatīt, ja par to ir ziņojums. Izdzēstas čata ziņas teksts pāriet uz atsevišķu arhīvu, ko redz tikai globālais administrators.

### Kā tas uzbūvēts
- Migrācija v18 (`supabase/migrations/20261208090000_v18_soft_delete_core.sql` un `..._rls.sql`): `posts` un `comments` kolonnas `deleted_at` un `deleted_by`. Tiešās `DELETE` politikas un tiesības noņemtas. Funkcijas `rpc_delete_post(p_post)` un `rpc_delete_comment(p_comment)` atļauj autoram, grupas kapteinim un globālajam administratoram, atkārtots izsaukums neko nemaina. `rpc_moderate_report(p_report, p_action)` ar darbībām `remove` un `dismiss` ir tikai globālajam administratoram. Lasīšanas politikas, viesu skati, balsis un emoji reakcijas izdzēsto neredz. Trigeri aizliedz atjaunošanu, izdzēstas tēmas labošanu un jaunas atbildes, balsis un reakcijas izdzēstai tēmai. Storage tīrīšana izdzēstas tēmas vai atbildes failu dzēš pēc 30 dienām, ja nav atvērta ziņojuma.
- Migrācija v18b (`20261208090200_v18b_message_archive_core.sql` un `..._rls.sql`): tabula `moderation_archive`. Kad ziņai uzliek `deleted_at`, trigeris `guard_message_update` saglabā tekstu, GIF un uzlīmi arhīvā, un ziņā tie kļūst null. Arhīvu lasa tikai globālais administrators, rakstīt nevar neviens lietotājs. Migrācija v18c pievieno ārējo atslēgu uz `messages` ar `on delete cascade`.
- `lib/actions/forum.ts` servera darbība `deleteForumItem` sauc `rpc_delete_post` vai `rpc_delete_comment`. `lib/actions/admin.ts` `moderateReport` sauc `rpc_moderate_report`.
- `components/forum/DeleteForumItem.tsx` ir poga un logs. Tēmas lapa `app/(app)/g/[slug]/[kanals]/[id]/page.tsx` pogu rāda autoram, kapteinim un globālajam administratoram. Datubāze to pašu pārbauda vēlreiz.
- `lib/data/forum.ts` filtrē `deleted_at`, jo globālais administrators caur RLS redz arī izdzēsto. `lib/data/admin.ts` atzīmē izdzēstos mērķus un izdzēstas ziņas tekstu ņem no arhīva.

### Kuru prasību tas izpilda
`CLAUDE.md`: lietotāji ir nepilngadīgi, katram ierakstam ir "Ziņot", globālie administratori redz arī privāto grupu saturu. Klienta kartīte TL-E0EBB431: vairāki administratori ar tiesībām savā grupā. `docs/BACKLOG.md` sadaļa K: lomu gājiens kapteinim un administratoram (atstāts 6. ciklā) un mīkstā dzēšana tēmām un atbildēm (atstāta 18. ciklā). Drošības puse aprakstīta `drosiba.md` sadaļā "Cikls 21".

### Kā tas pārbaudīts
- `e2e/moderesana.spec.ts` (4 testi, 390 px): biedrs neredz "Dzēst tēmu" pie kapteiņa tēmas, izdzēš savu tēmu, tā pazūd no saraksta un atver 404. Kapteinis izdzēš biedra atbildi savā grupā. Globālais administrators `/admin` nospiež "Dzēst tēmu" un "Jā, dzēst tēmu", ziņojums aizveras, tēma pazūd arī viņam un biedram. Katrā solī tests pārbauda `deleted_at`, `deleted_by` un ziņojuma statusu datubāzē.
- `e2e/lomas.spec.ts`: 4 lomas, 24 lapas, 390 un 1440 px. Jaunas pārbaudes: čata pogas "Ielikt emoji", "Sūtīt GIF" un "Pievienot failu" ir tikai biedram, "Dzēst tēmu" tikai kapteinim savā grupā un administratoram, "Mainīt profila bildi" tikai profila īpašniekam, "Kārtot grupas" tikai ienākušam lietotājam.
- `supabase/test.sql` testi 110 līdz 121. `npm run db:attack` 39 jauni mēģinājumi (`scripts/attack/cases-softdelete.ts`), kopā 340, visi atteikti.
- Aģents `drosibas-audits`: 0 kritisku, 1 augsts (izlabots ar v18b), 1 vidējs un 3 zemi (atstāti, aprakstīti `drosiba.md`). Aģents `tekstu-redaktors` pārrakstīja 8 tekstus. Aģents `dizaina-qa` atrada 8 defektus, 5 izlaboti (pogas "Dzēst" un "Ziņot" telefonā 44 px, apstiprinājums un nosaukums pēc veida `/admin`, mierīgāka pogas krāsa, logu virsraksti burtveidolā Bricolage). Atstāti: gaišā režīma attēli, Next izstrādes poga attēlos (BACKLOG punkts 14), attēls kapteiņa skatam.

### Attēli
- 54. attēls. Logs "Dzēst tēmu?" administratoram telefonā, 390 px (`atteli/54-dzest-temu-390.png`).
- 55. attēls. Logs "Dzēst tēmu?" datorā, 1440 px (`atteli/55-dzest-temu-1440.png`).
- 56. attēls. Ziņojums `/admin` ar pogām "Dzēst tēmu" un "Noraidīt ziņojumu", 390 px (`atteli/56-admin-zinojums-390.png`).
- 57. attēls. Tas pats datorā, 1440 px (`atteli/57-admin-zinojums-1440.png`).

## 14. Meklēšana un draugi

### Ko tas dod lietotājam
Ienācis lietotājs cita lietotāja profilā redz pogu "Pievienot draugu". Pēc tās poga kļūst par uzrakstu "Pieprasījums nosūtīts" ar pogu "Atsaukt". Otrs lietotājs pieprasījumu redz jaunajā lapā `/draugi` un var to pieņemt vai noraidīt. Ja abi viens otram nosūta pieprasījumu, tie kļūst par draugiem uzreiz. Draugu profilā ir pogas "Draugi" un "Noņemt no draugiem". Profilā redzams arī šī cilvēka draugu saraksts ar saitēm uz viņu vākiem.

Lapā `/draugi` ir trīs daļas: draugi ar zaļu punktu tiem, kas šobrīd ir tiešsaistē, pieprasījumi (ienākošie un paša nosūtītie) un bloķētie. Katrā profilā ir poga "Bloķēt" ar apstiprinājumu. Bloķēšana uzreiz noņem draudzību. Bloķētais lietotājs vairs neredz bloķētāja draugu sarakstu un nevar nosūtīt pieprasījumu. Kļūdas teksts viņam ir tāds pats kā neesošam lietotājam, tāpēc viņš neuzzina, ka ir bloķēts. Bloķēšanu var atcelt lapā `/draugi`.

Meklēšana atveras ar Cmd+K vai Ctrl+K jebkurā lietotnes lapā, ar lupas pogu grupu joslā un ar pogu "Meklēt" telefona apakšējā joslā. Tā meklē cilvēkus pēc segvārda, grupas, foruma tēmas un pasākumus, katram veidam līdz 5 rezultātiem. Rezultātus izvēlas ar bultiņām, Enter atver, Esc aizver. Viesis meklē tikai publiskās grupās, tēmās un pasākumos, cilvēkus viņš neredz.

### Kā tas uzbūvēts
- Migrācija v19 (`supabase/migrations/20261208100000_v19_friends_core.sql` un `..._rls.sql`): tabula `friendships` (pieprasītājs, adresāts, statuss `pending` vai `accepted`, laiki) ar unikālu indeksu pārim neatkarīgi no virziena un tabula `user_blocks`. Trigeris `guard_friendship` aizliedz draudzības rindu starp bloķētiem lietotājiem arī ar servisa atslēgu. Abu profilu rindas tiek bloķētas (`FOR UPDATE`), lai divi pretēji pieprasījumi vienlaikus neizveido divas rindas.
- Funkcijas `rpc_friend_request`, `rpc_friend_respond`, `rpc_friend_remove`, `rpc_block_user` un `rpc_unblock_user`. Tiešas rakstīšanas tiesību pārlūkam nav. Migrācija v19b (`20261208100200_v19b_friends_hardening_core.sql` un `..._rls.sql`) pēc drošības audita pievieno žurnālu `friend_request_log`: pieprasījumu skaits ir ierobežots ar 20 stundā arī tad, ja tos atsauc, un tam pašam cilvēkam var sūtīt vienu pieprasījumu 24 stundās. Ja adresāts sūtītāju bloķējis, funkcija atbild tāpat kā parasti un neko neieraksta.
- RLS: draudzības dalībnieki redz savas rindas. Citi ienākuši lietotāji redz tikai apstiprinātas draudzības, un tikai tad, ja neviena puse viņu nav bloķējusi (`vaibo_friendship_visible`). Bloķējumu sarakstu redz tikai bloķētājs. Viesis neredz neko.
- `lib/actions/friends.ts` (5 servera darbības ar uuid pārbaudi), `lib/data/friends.ts` (saraksti un attiecība ar vienu profilu), `lib/actions/search.ts` (garums līdz 60 zīmēm, `%` un `_` aizsargāti, RLS nosaka, ko lietotājs redz).
- Klātbūtne: `components/presence/OnlinePresence.tsx` pievienojas Supabase Realtime kanālam `presence:online` ar lietotāja ID un nodod tiešsaistes sarakstu draugu lapai.
- Saskarne: `app/(app)/draugi/page.tsx`, `components/friends/FriendControls.tsx` un `FriendsPanels.tsx`, `components/search/SearchPalette.tsx` un `SearchButton.tsx`. Grupu joslā un telefona joslā pievienotas pogas, izkārtojums nav mainīts.
- Demo: `npm run demo:friends` izveido 80 draudzības un 2 pieprasījumus starp 40 demo lietotājiem. Katram ir vismaz 4 draugi.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 9 (meklēšana, draugu pieprasījums, pieņemšana, noņemšana, bloķēšana, draugu saraksts ar klātbūtni). Klienta kartīte TL-E0EBB431: relācijas starp biedriem. `CLAUDE.md`: lietotāji ir nepilngadīgi, tāpēc draudzība ir abpusēja un bloķēšana uzreiz slēdz piekļuvi. Draudzība ir pamats punktam 9a, jo privātās ziņas būs tikai starp apstiprinātiem draugiem.

### Kā tas pārbaudīts
- `e2e/draugi.spec.ts` ar diviem lietotājiem: A nosūta pieprasījumu no B profila, B to pieņem lapā `/draugi`, abi redz viens otru draugos. A bloķē B, B vairs neredz A draugu sarakstu un nevar nosūtīt pieprasījumu. Cmd+K atrod B pēc segvārda, un Enter atver profilu.
- `supabase/test.sql` testi 122 līdz 136: pieprasījums, abpusējs pieprasījums, pieprasījums sev, dubults pāris, bloķēšana abos virzienos, bloķēšana noņem draudzību, atbild tikai adresāts, 21. pieprasījums stundā, bloķēts lietotājs neredz bloķētāja draugus (130. tests), tieša rakstīšana aizliegta, profila dzēšana dzēš rindas, bloķētajam klusa atbilde (133), "nosūta, atsauc" cikls apstājas pie 21. pieprasījuma (134), 24 stundu noteikums (135), žurnāls lietotājam nav lasāms (136).
- `npm run db:attack` 20 jauni mēģinājumi (`scripts/attack/cases-friends.ts`), kopā 360, visi atteikti.
- Aģents `drosibas-audits`: 0 kritisku, 3 augsti un 1 vidējs (izlaboti ar v19b), 4 zemi (2 izlaboti, 2 aprakstīti `drosiba.md` sadaļā "Cikls 22"). Aģents `tekstu-redaktors` pārrakstīja 3 tekstus. Aģents `dizaina-qa` atrada 8 defektus, 7 izlaboti (bezsaistes avatāra kontrasts, tiešsaistes punkts, aizvēršanas poga un iebraukšana meklēšanas logam, avatāri rezultātos, "Noņemt no draugiem" ar apstiprinājumu, tukšie stāvokļi). Atstāts: "Noņemt" un "Bloķēt" profilā vienā izvēlnē.

### Attēli
- 58. attēls. Lapa "Draugi" telefonā, 390 px (`atteli/58-draugi-390.png`).
- 59. attēls. Lapa "Draugi" datorā, 1440 px (`atteli/59-draugi-1440.png`).
- 60. attēls. Profils ar draugu pogām telefonā, 390 px (`atteli/60-profils-390.png`).
- 61. attēls. Profils ar draugu pogām un draugu sarakstu datorā, 1440 px (`atteli/61-profils-1440.png`).
- 62. attēls. Meklēšanas logs telefonā, 390 px (`atteli/62-meklesana-390.png`).
- 63. attēls. Meklēšanas logs pēc Cmd+K datorā, 1440 px (`atteli/63-meklesana-1440.png`).

## 15. Izstrādes indikators izslēgts

### Ko tas dod lietotājam
Izstrādes režīmā (`npm run dev`) Next.js ekrāna apakšējā kreisajā stūrī zīmēja apaļu "N" pogu. Telefonā tā aizsedza pirmo pogu apakšējā navigācijas joslā. Tagad poga netiek zīmēta, un Adrians, pārbaudot lietotni uz sava datora, redz to pašu, ko lietotāji. Produkcijas versijā šī poga nekad nebija redzama, tāpēc lietotājiem nekas nemainās.

### Kā tas uzbūvēts
- `next.config.ts`: iestatījums `devIndicators: false`. Datubāze, maršruti un komponentes nav mainītas.
- Otra punkta daļa, stikla efekts navigācijai, jau bija izdarīta agrāk: `components/shell/MobileBar.tsx` un `components/ui/GlassNav.tsx` izmanto caurspīdīgu fonu `bg-glass` ar `backdrop-blur-xl`. Šajā ciklā tas netika mainīts.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 14 un Adriana piezīme, ka izstrādes indikators aizsedz apakšējo joslu.

### Kā tas pārbaudīts
- `npm run build` bez kļūdām un `npm run test:e2e` ar visiem esošajiem testiem. Jauns tests netika rakstīts, jo indikators eksistē tikai izstrādes režīmā, bet e2e testi palaiž produkcijas versiju.

### Attēli
Jauni attēli netika uzņemti. Apakšējā josla telefonā redzama 60. attēlā (`atteli/60-profils-390.png`).

## 16. Projektu iesniegšana: līdz 3 dienā

### Ko tas dod lietotājam
Grupas kanālā "projekti" lietotājs ar pogu "Iesniegt projektu" atver logu un ieraksta nosaukumu, GitHub saiti, demo saiti un aprakstu. Līdz šim pēc pirmā projekta logs palika stāvoklī "Iesniegts". Atverot to vēlreiz, formas vairs nebija, un otru projektu varēja iesniegt tikai pēc lapas pārlādes. Adrians šo kļūdu atrada, kad mēģināja iesniegt otro projektu. Tagad katra atvēršana sāk ar tukšu formu, un pēc iesniegšanas logā ir poga "Iesniegt vēl vienu".

Formā ir rinda "Šodien vēl vari iesniegt 2 no 3.". Pēc trešā projekta logs saucas "Šodien vairs nevar iesniegt" un pasaka: "Šodien jau ir iesniegti 3 projekti. Nākamo varēsi iesniegt rīt.". Diena sākas Rīgas pusnaktī. Ja lietotājs to pašu GitHub repozitoriju iesniedz otrreiz, kļūda saka: "Šis GitHub repozitorijs no tevis jau ir iesniegts. Iesniedz citu.". Lielie burti un galotne `.git` neko nemaina, jo GitHub adreses nav reģistrjutīgas.

### Kā tas uzbūvēts
- Migrācija v20 (`supabase/migrations/20261208180000_v20_ship_limits_core.sql` un `..._rls.sql`): trigeris `ships_guard_insert` pirms katras jaunas rindas tabulā `ships` saskaita lietotāja šodienas iesniegumus pēc Rīgas laika (`vaibo_ships_today`, `vaibo_today`). Ja to jau ir 3, trigeris atsaka ar kļūdu P0001 un norādi `ship_daily_limit`. Skaitās arī noraidītie projekti. Demo rindas (`is_demo`) neskaitās, un pārlūks šo kolonnu ielikt nevar. Trigeris paņem lietotāja konsultatīvo slēdzeni, tāpēc divi vienlaicīgi pieprasījumi nevar abi būt "trešais".
- Unikāls indekss `ships_user_repo_unique` uz `(user_id, vaibo_repo_key(repo_url))`. Funkcija `vaibo_repo_key` pārvērš adresi mazajos burtos un noņem `.git` un beigu slīpsvītru.
- `rpc_ships_left_today()` atgriež, cik projektu ienākušais lietotājs šodien vēl var iesniegt. Tā skaita tikai paša iesniegumus. Palīgfunkcijas pārlūkam nav izsaucamas.
- Migrācija v20b (`20261208180200_v20b_ship_limits_hardening_core.sql` un `..._rls.sql`) pēc drošības audita: trigeris vispirms pārbauda, vai `user_id` ir pats lietotājs. Agrāk ar svešu `user_id` varēja no kļūdas koda uzzināt, vai cits cilvēks šodien jau iesniedzis 3 projektus. Visām funkcijām `search_path` beidzas ar `pg_temp`. Teksts ir bez dzimtes.
- `lib/ships/limits.ts`: limits 3 un datubāzes kļūdu pārvēršana tekstā (23505 dublikāts, `ship_daily_limit`, 42501 nav grupas biedrs). `lib/actions/ships.ts` (`submitShip` atgriež arī atlikumu), `lib/data/ships.ts` (`getShipsLeftToday`), `components/ships/ShipForm.tsx` (tukša forma katrā atvēršanā, trīs stāvokļi ar savu virsrakstu), `components/club/views/ProjectsChannel.tsx`.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 23 un Adriana lēmums 08.12. 09:10 "Projektus var iesniegt līdz 3 dienā". `CLAUDE.md`: noteikumi dzīvo datubāzē, tāpēc limitu un dublikātu pārbauda trigeris un indekss, un forma tikai parāda atlikumu.

### Kā tas pārbaudīts
- `e2e/projekti.spec.ts`: jauns lietotājs iesniedz pirmo projektu, aizver logu, atver to vēlreiz un iesniedz otro (tieši šis ceļš agrāk nestrādāja). Pēc tam tas pats repozitorijs ar lielajiem burtiem dod dublikāta kļūdu, trešais projekts iet cauri, un ceturtajā atvēršanā formas vairs nav.
- `supabase/test.sql` testi 137 līdz 141: 3 projekti der un ceturtais dod P0001 ar norādi `ship_daily_limit` (137), dublikāts ar lielajiem burtiem un `.git` dod 23505, cits lietotājs to pašu repozitoriju var iesniegt (138), slikta adrese joprojām dod CHECK kļūdu 23514 (139), `rpc_ships_left_today` atgriež 3, 2 un 0, viesim un svešam skaitam 42501 (140), svešs `user_id` dod 42501 neatkarīgi no svešā skaita, 4 rindas vienā vaicājumā dod P0001 un 0 rindu (141).
- `lib/ships/limits.test.ts`: 2 vienībtesti kļūdu tekstiem un atlikuma tekstam.
- `npm run db:attack`: 7 jauni mēģinājumi (`scripts/attack/cases-ships.ts`): ceturtais projekts, ar `is_demo`, ar vakardienas datumu, sava projekta pārcelšana uz vakardienu, sava projekta dzēšana, svešs skaits, viesa atlikums. Visi atteikti.
- Aģents `drosibas-audits`: 0 kritisku, 0 augstu, 1 vidējs un 4 zemi. Vidējais un 3 zemie izlaboti ar v20b, 1 zems aprakstīts `drosiba.md`. Aģents `tekstu-redaktors` pārrakstīja 2 kļūdu tekstus. Aģents `dizaina-qa` atrada 9 defektus, 8 izlaboti.

### Attēli
- 64. attēls. Projekta forma ar atlikumu "3 no 3" telefonā, 390 px (`atteli/64-projekts-forma-390.png`).
- 65. attēls. Projekta forma datorā, 1440 px (`atteli/65-projekts-forma-1440.png`).
- 66. attēls. Logs "Projekts iesniegts" ar pogām "Aizvērt" un "Iesniegt vēl vienu" telefonā, 390 px (`atteli/66-projekts-iesniegts-390.png`).
- 67. attēls. Logs "Projekts iesniegts" datorā, 1440 px (`atteli/67-projekts-iesniegts-1440.png`).
- 68. attēls. Logs "Šodien vairs nevar iesniegt" telefonā, 390 px (`atteli/68-projekts-limits-390.png`).
- 69. attēls. Logs "Šodien vairs nevar iesniegt" un 3 gaidošie projekti datorā, 1440 px (`atteli/69-projekts-limits-1440.png`).

## 17. Maskots Vaibiņš lietotnē

### Ko tas dod lietotājam
Vaibo maskots ir Vaibiņš, dzeltens lūsis ar zilām austiņām un violetu hūdiju. Adrians 08.12. apstiprināja 6 viņa noskaņas, un tagad tās ir redzamas lietotnē. Ienākšanas lapā Vaibiņš māj ar ķepu. Jauns grupas biedrs pirmajā nedēļā čata augšā redz joslu "Tu esi grupā ..." ar to pašu mājošo Vaibiņu, un pēc pogas "Aizvērt" josla vairs nerādās. Onboarding solī "Tava pirmā uzlīme" un pie paša apstiprināta projekta kanālā "projekti" Vaibiņš piemiedz aci. Tukšajos stāvokļos (nav tēmu, pasākumu, projektu vai biļešu) un ielādes laikā Vaibiņš klausās mūziku, un ielādē viņš viegli šūpojas. 404 lapā, ienākšanas kļūdu lapā un lapā "Lapa neielādējās" Vaibiņš ir pārsteigts. Sākumlapas noslēgumā ir pamata Vaibiņš, un tas pats zīmējums ir lietotnes ikona pārlūka cilnē un manifestā.

Uzlīmju katalogā ir 6 Vaibiņa uzlīmes. Tās nopelna, krājot citas uzlīmes: 1 uzlīme dod "Vaibiņš māj", 2 dod "Vaibiņš", 4 dod "Vaibiņš piemiedz aci", 6 dod "Vaibiņš klausās mūziku", 8 dod "Vaibiņš pārsteigts" un 10 dod holo uzlīmi "Vaibiņš kapucē". Tāpēc jauns lietotājs pēc onboarding profilā redz 2 uzlīmes.

### Kā tas uzbūvēts
- `lib/mascot.ts`: 6 noskaņas (`pamats`, `mirklis`, `sveiks`, `muzika`, `ups`, `kapuce`) ar failu nosaukumiem un funkcija `mascotSize`, kas izmēru vienmēr tur no 96 līdz 200 px.
- `components/ui/MascotSlot.tsx`: attēls no `public/vaibins/` ar izvēli `mood`, izmēru un `sway`. Attēls ir dekoratīvs (tukšs `alt`), jo blakus vienmēr ir teksts. Atribūts `data-mascot` ļauj testiem saskaitīt maskotus skatā. Šūpošanās ir CSS animācija `mascot-sway` failā `app/globals.css`, un tā darbojas tikai ar `prefers-reduced-motion: no-preference`.
- `components/ui/MascotNotice.tsx`: vienreizēja josla ar Vaibiņu, virsrakstu, tekstu un pogu "Aizvērt". Aizvēršanu atceras pārlūka `localStorage`. Serverī josla nerādās, tāpēc servera un pārlūka HTML sakrīt. To lieto `components/club/GroupWelcome.tsx` (sveiciens pirmās 7 dienas pēc `club_members.joined_at`) un `components/club/views/ProjectsChannel.tsx` (paša apstiprināts projekts šajā grupā pēdējās 14 dienās, `getMyLatestApprovedShip` failā `lib/data/ships.ts`).
- Jaunas lapas: `app/not-found.tsx` (404), `app/error.tsx` un `app/(app)/error.tsx` ar kopīgu `components/ui/ErrorScreen.tsx` (kļūdas tekstu lietotājam nerāda), `components/ui/AppLoading.tsx` (ielāde lietotnes iekšienē, grupu josla paliek vietā). Ielāde ir tikai lapām "Atklāt", "Balvas", "Draugi" un "Mani pasākumi". Ja `loading.tsx` stāv lapai, kas sauc `notFound()`, Next.js atbildi sāk ar statusu 200, un 404 statuss pazūd. To atrada `e2e/lomas.spec.ts` (viesim `/admin` deva 200) un `e2e/moderesana.spec.ts`.
- `app/icon.svg` ir `public/vaibins/pamats.svg` kopija. Vecā ikona `public/icon.svg` ir noņemta, un `public/manifest.webmanifest` rāda uz `/vaibins/pamats.svg`.
- Migrācija v21 (`supabase/migrations/20261208183000_v21_vaibins_stickers_core.sql` un `..._rls.sql`): 6 rindas tabulā `stickers`, funkcija `vaibo_grant_vaibins` un trigeris `user_stickers_vaibins` pēc katras jaunas rindas tabulā `user_stickers`. Trigeris saskaita lietotāja uzlīmes bez Vaibiņa uzlīmēm un piešķir visas sasniegtās. Vaibiņa uzlīme pati trigeri neiedarbina, tāpēc rekursijas nav. Konsultatīvā slēdzene neļauj diviem vienlaicīgiem ierakstiem izlaist slieksni. Abas funkcijas pārlūkam nav izsaucamas. Migrācija arī piešķīra Vaibiņa uzlīmes esošajiem lietotājiem: Supabase tās bija 164 uzlīmes 42 lietotājiem.
- Maskota faili `public/vaibins/` nav mainīti. Izkārtojums nav mainīts: Vaibiņš nāk klāt esošajām vietām.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 33 un Adriana lēmums 08.12. 09:46 "der visas 6 noskaņas". `CLAUDE.md`: maskotu nepārzīmē un failus nemaina. `docs/DIZAINS.md` sadaļa "Kustība": kustība ir tikai ielādes laikā, un ar `prefers-reduced-motion` viss stāv. Vietas `kapuce` (darbnīca un Compilo) vēl nav, jo darbnīca (punkts 11) un Compilo (punkts 31) vēl nav uztaisīti.

### Kā tas pārbaudīts
- `e2e/maskots.spec.ts`: 404 lapa atgriež statusu 404 un rāda `ups`. Ienākšanā ir `sveiks`, ienākšanas kļūdā `ups`, sākumlapas beigās `pamats`. Ikonas saite ved uz Vaibiņa SVG. Jauns lietotājs onboarding 3. solī redz `mirklis`, grupā redz sveicienu, aizver to, un pēc pārlādes tas vairs nerādās. Profilā ir 2 uzlīmes, arī "Vaibiņš māj". Tukšajā biļešu lapā ir `muzika`. Pēc projekta apstiprināšanas projektu kanālā ir `mirklis`. Katrā skatā tests pārbauda, ka maskots ir tieši viens.
- `lib/mascot.test.ts`: 4 vienībtesti (katram failam ir attēls, noskaņu ir 6, izmērs 96 līdz 200 px, sveša noskaņa netiek pieņemta).
- `supabase/test.sql` testi 142 līdz 147: katalogā 6 Vaibiņa uzlīmes, ko redz arī viesis (142), 1 uzlīme dod tikai "Vaibiņš māj" (143), 4 uzlīmes dod 3 Vaibiņus un 12 uzlīmes dod visus 6 (144), Vaibiņa uzlīme neskaitās (145), atkārtota aizpildīšana neko nedublē (146), pārlūks funkcijas izsaukt nevar (147).
- `npm run db:attack`: 2 jauni mēģinājumi (`scripts/attack/cases-rpc.ts`): `sticker_on_sticker` un `vaibo_grant_vaibins` ar svešu ID. Abi atteikti.
- Aģents `drosibas-audits`: 0 kritisku, 0 augstu, 0 vidēju, 2 zemi. Kļūdu žurnāls vairs neraksta kļūdas tekstu, un dubultā `/icon.svg` ir noņemta. Otrs zemais (aizpildīšana vienā transakcijā) ir aprakstīts `drosiba.md`.
- Aģents `tekstu-redaktors` pārrakstīja 4 tekstus (kļūdu lapas virsraksts un teksts, poga "Aizvērt", teksts par apstiprinātu projektu). Aģents `dizaina-qa` divās kārtās atrada 8 obligātus defektus un 4 gaumes jautājumus. Visi obligātie un 4 gaumes jautājumi ir izlaboti, trešajā kārtā defektu nav.
- Visi 34 e2e testi iziet.

### Attēli
- 70. attēls. Ienākšanas lapa ar Vaibiņu, kas māj ar ķepu telefonā, 390 px (`atteli/70-maskots-ienakt-390.png`).
- 71. attēls. Ienākšanas lapa ar Vaibiņu, kas māj ar ķepu datorā, 1440 px (`atteli/71-maskots-ienakt-1440.png`).
- 72. attēls. Sveiciena josla jaunam grupas biedram čata augšā telefonā, 390 px (`atteli/72-maskots-grupa-sveiks-390.png`).
- 73. attēls. Sveiciena josla jaunam grupas biedram čata augšā datorā, 1440 px (`atteli/73-maskots-grupa-sveiks-1440.png`).
- 74. attēls. Onboarding solis "Tava pirmā uzlīme" ar Vaibiņu, kas piemiedz aci telefonā, 390 px (`atteli/74-maskots-pirma-uzlime-390.png`).
- 75. attēls. Onboarding solis "Tava pirmā uzlīme" ar Vaibiņu, kas piemiedz aci datorā, 1440 px (`atteli/75-maskots-pirma-uzlime-1440.png`).
- 76. attēls. Josla par apstiprinātu projektu kanālā "projekti" telefonā, 390 px (`atteli/76-maskots-projekts-apstiprinats-390.png`).
- 77. attēls. Josla par apstiprinātu projektu kanālā "projekti" datorā, 1440 px (`atteli/77-maskots-projekts-apstiprinats-1440.png`).
- 78. attēls. Tukšā lapa "Mani pasākumi" ar Vaibiņu, kas klausās mūziku telefonā, 390 px (`atteli/78-maskots-tukss-biletes-390.png`).
- 79. attēls. Tukšā lapa "Mani pasākumi" ar Vaibiņu, kas klausās mūziku datorā, 1440 px (`atteli/79-maskots-tukss-biletes-1440.png`).
- 80. attēls. 404 lapa ar pārsteigtu Vaibiņu telefonā, 390 px (`atteli/80-maskots-404-390.png`).
- 81. attēls. 404 lapa ar pārsteigtu Vaibiņu datorā, 1440 px (`atteli/81-maskots-404-1440.png`).
- 82. attēls. Ienākšanas kļūdas lapa ar pārsteigtu Vaibiņu telefonā, 390 px (`atteli/82-maskots-ienakt-kluda-390.png`).
- 83. attēls. Ienākšanas kļūdas lapa ar pārsteigtu Vaibiņu datorā, 1440 px (`atteli/83-maskots-ienakt-kluda-1440.png`).
- 84. attēls. Sākumlapas noslēgums ar pamata Vaibiņu telefonā, 390 px (`atteli/84-maskots-sakumlapa-beigas-390.png`).
- 85. attēls. Sākumlapas noslēgums ar pamata Vaibiņu datorā, 1440 px (`atteli/85-maskots-sakumlapa-beigas-1440.png`).
- 86. attēls. 404 lapa gaišajā režīmā telefonā, 390 px (`atteli/86-maskots-404-gaiss-390.png`).
- 87. attēls. 404 lapa gaišajā režīmā datorā, 1440 px (`atteli/87-maskots-404-gaiss-1440.png`).
- 88. attēls. Ienākšanas lapa gaišajā režīmā telefonā, 390 px (`atteli/88-maskots-ienakt-gaiss-390.png`).
- 89. attēls. Ienākšanas lapa gaišajā režīmā datorā, 1440 px (`atteli/89-maskots-ienakt-gaiss-1440.png`).

## 18. Klase, uzdevumi un Google Classroom imports

### Ko tas dod lietotājam
Veidojot jaunu grupu, tagad var izvēlēties veidu "Grupa" vai "Klase". Klase vienmēr ir privāta, jo skolēni ir nepilngadīgi un iesniegtie darbi nav publiski. Klasei ir tie paši kanāli kā grupai un vēl kanāls "uzdevumi". Klases izveidotājs ir skolotājs. Biedru joslā skolotājiem ir sava sadaļa "Skolotāji" un nozīmīte, un klasē var būt līdz 5 skolotājiem (tas pats noteikums kā grupas administratoriem).

Skolotājs kanālā "uzdevumi" spiež "Jauns uzdevums" un ieraksta nosaukumu, aprakstu, termiņu Rīgas laikā, saiti un pielikumu. Uzdevumu var labot un dzēst. Pie katra uzdevuma ir poga "Iesniegumi: N no M", kas atver visu klases skolēnu sarakstu ar statusu, iesniegto tekstu, saiti un failu. Katram iesniegumam skolotājs ieraksta vērtējumu (piemēram "9" vai "ieskaitīts") un komentāru.

Skolēns redz uzdevumus pēc termiņa: tuvākais augšā, bez termiņa beigās. Katram uzdevumam ir statuss: "Nav sākts", "Iesniegts", "Novērtēts" vai "Nokavēts". Ar pogu "Atzīmēt kā izdarītu" skolēns atzīmē paveikto vienā klikšķī. Ar pogu "Iesniegt darbu" var pievienot komentāru, saiti un failu līdz 10 MB. Iesniegto darbu redz tikai pats skolēns un skolotāji, klasesbiedri to neredz. Kamēr darbs nav novērtēts, to var atsaukt. Pēc vērtēšanas kartītē ir vērtējums un skolotāja komentārs.

24 stundas un 2 stundas pirms termiņa skolēns, kurš vēl nav iesniedzis, saņem atgādinājumu. Tas parādās joslā "Tuvojas termiņš" kanāla augšā. Saite atgādinājumā atver sarakstu tieši pie uzdevuma. Zvaniņš visai lietotnei būs punktā 10.

Skolotājs klasē redz joslu "Google Classroom". Poga "Piesaistīt Google Classroom" piesaista skolotāja Google kontu Vaibo kontam un prasa atļauju lasīt kursus un uzdevumus. Pēc tam skolotājs izvēlas savu Classroom kursu, un tā publicētie uzdevumi ienāk Vaibo ar nosaukumu, aprakstu, termiņu un saiti "Atvērt Classroom". Šādiem uzdevumiem ir zīme "no Classroom". Poga "Sinhronizēt" ielasa izmaiņas uzreiz, un GitHub Action to dara reizi stundā. Atkārtots imports uzdevumus nedublē, un skolotāja izdzēstu uzdevumu atpakaļ neliek. Poga "Atsaistīt" noņem kursu un atsauc Google piekļuvi, ielādētie uzdevumi paliek. Uzdevumi strādā arī bez Google: Classroom ir papildu ērtība.

Pie skolotāja komentāra un pie iesnieguma ir "Ziņot", jo tā ir saruna starp pieaugušo un nepilngadīgo. Ja skolēns un skolotājs viens otru bloķējuši, vērtējumu ierakstīt nevar.

### Kā tas uzbūvēts
- Migrācija v22 (`supabase/migrations/20261208190000_v22_classes_core.sql` un `..._rls.sql`):
  - `clubs.kind` (`group` vai `class`). Pēc izveides veidu mainīt nevar, galvenā grupa nevar būt klase, un klase vienmēr ir privāta (CHECK `clubs_class_private`).
  - Kanāla veids `assignments`. Jaunai klasei trigeris izveido kanālu "uzdevumi".
  - Tabulas `assignments` (nosaukums, apraksts, termiņš UTC, saite, pielikums, avots `vaibo` vai `classroom`, Classroom ID un saite, mīkstā dzēšana) un `assignment_submissions` (teksts, saite, fails, iesniegšanas laiks, vērtējums, komentārs, vērtētājs).
  - Funkcijas `vaibo_is_teacher`, `vaibo_assignment_status` un `rpc_create_assignment`, `rpc_update_assignment`, `rpc_delete_assignment`, `rpc_submit_assignment` (līdz 30 stundā), `rpc_unsubmit_assignment`, `rpc_grade_submission`, `rpc_mark_notifications_read`. Pārlūks šajās tabulās tieši neraksta.
  - Tabula `notifications` un funkcija `vaibo_send_assignment_reminders`. Supabase `pg_cron` darbs `vaibo-assignment-reminders` to palaiž ik pēc 10 minūtēm. Unikāls `(user_id, assignment_id, kind)` neļauj atgādinājumam atkārtoties.
  - Tabulas `classroom_tokens` (Google piekļuve, tikai servisa atslēgai) un `classroom_links` (kurss klasei, lasa tikai skolotāji) un funkcija `vaibo_classroom_upsert`, kas importē pēc unikāla Classroom uzdevuma ID.
  - Iesnieguma failu redz tikai iesniedzējs, skolotāji un globālais administrators (`attachment_visible`). Uzdevumu un iesniegumu failus Storage tīrīšana nedzēš (`attachment_in_use`). "Ziņot" pieņem arī uzdevumu.
- Migrācija v22b (`supabase/migrations/20261208191000_v22b_classes_hardening_core.sql` un `..._rls.sql`): iesniegumam `id` un ziņojuma veids `submission`, vērtēšana atteikta, ja ir bloķēšana, iekšējo funkciju tiesības atņemtas jau pamata failā, 30 uzdevumi stundā vienam skolotājam.
- Lietotne: `lib/data/assignments.ts`, `lib/actions/assignments.ts`, `lib/actions/classroom.ts`, komponentes mapē `components/assignments/` un `components/club/views/AssignmentsChannel.tsx`. Termiņu no Rīgas laika uz UTC pārvērš `lib/assignments/time.ts`, statusus rēķina `lib/assignments/status.ts` (tie paši noteikumi kā datubāzē).
- Classroom: `lib/classroom/` (tvērumi, Google atbilžu pārbaude ar zod, API klients ar lapošanu un 10 s laika limitu, piekļuves glabāšana un atjaunošana, sinhronizācija), `scripts/classroom-sync.ts` (`npm run classroom:sync`) un `.github/workflows/classroom-sync.yml` (reizi stundā). Piesaiste notiek ar Supabase `linkIdentity` (Google, `access_type=offline`, `prompt=consent`), un atgriešanās ceļš `app/auth/callback/route.ts` Google piekļuvi saglabā tikai serverī. Tvērumi: `classroom.courses.readonly` un `classroom.coursework.students.readonly`, jo `courseWork.list` pieņem tikai `classroom.coursework.*` tvērumus. Termiņš bez laika ir 23:59 Rīgas laikā.
- Demo: `npm run demo:class` izveido klasi "Programmēšana 2. kurss" ar skolotāju, 10 biedriem, 6 uzdevumiem un 11 iesniegumiem visos 4 statusos.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 13 un Adriana piezīmes 08.12. 17:52 un 18:29 (Classroom imports ir šīs būves daļa, punkts 13 ir galvenais). Klienta kartīte TL-E0EBB431: vairāki administratori (līdz 5 skolotājiem klasē) un biedru relācijas. `CLAUDE.md`: noteikumi dzīvo datubāzē, jutīgās tabulās raksta tikai `rpc_*`, katram publicētam ierakstam ir "Ziņot".

### Kā tas pārbaudīts
- `e2e/klase.spec.ts` (10 testi): skolotājs izveido klasi un redz nozīmīti, izveido 2 uzdevumus ar termiņu, ielādē 3 uzdevumus no Classroom maketa un otrā sinhronizācijā tie nedublējas. Skolēns redz statusus "Nokavēts" un "Nav sākts", saņem atgādinājumus (divas palaišanas pēc kārtas dod tikai 3, skolotājam 0), iesniedz darbu ar komentāru un saiti, atzīmē otru kā izdarītu un paslēpj atgādinājumus. Skolotājs redz iesniegumu un novērtē. Skolēns redz vērtējumu, un atsaukt vairs nevar. 390 px platumā nav horizontālas ritjoslas. Gaišajā režīmā abi skati uzņemti 390 un 1440 px. Skolotājs atsaista Classroom, un ielādētie uzdevumi paliek.
- `lib/assignments/assignments.test.ts` (8 vienībtesti) un `lib/classroom/parse.test.ts` (14 vienībtesti): Rīgas laiks ziemā un vasarā, nederīgi datumi, visi 4 statusi, kārtība, Classroom termiņi ar un bez laika, melnraksti, sveša saite, lapošana.
- `supabase/test.sql` testi 148 līdz 170 (23 jauni): klases veids un kanāls, tikai skolotājs veido un vērtē, iesniegumu redz tikai autors un skolotāji, visi 4 statusi, atgādinājumu logi un dublikāti, Classroom imports bez dublikātiem, failu redzamība, "Ziņot", bloķēts skolēns, 30 uzdevumi stundā, iekšējās funkcijas pārlūkam slēgtas.
- `npm run db:attack`: 399 mēģinājumi, visi atteikti (`scripts/attack/cases-classes.ts`), arī svešas klases uzdevumu lasīšana, iesniegšana cita vārdā, vērtēšana kā skolēnam, `classroom_tokens` lasīšana un ziņojums par klasesbiedra iesniegumu.
- Aģents `drosibas-audits`: 0 kritisku, 1 augsts, 3 vidēji, 4 zemi. Augstais, 2 vidējie un 1 zemais izlaboti (migrācija v22b, pārbaude `syncClub`, poga "Atsaistīt"), pārējie aprakstīti `drosiba.md`.
- Aģents `tekstu-redaktors` pārrakstīja 13 tekstus 7 failos. Aģents `dizaina-qa` atrada 9 obligātus defektus un 5 gaumes jautājumus. Visi obligātie un 3 gaumes jautājumi ir izlaboti.

### Attēli
- 90. attēls. Jaunas grupas forma ar izvēlēto veidu "Klase" datorā, 1440 px (`atteli/90-klase-jauna-1440.png`).
- 91. attēls. Skolotāja skats kanālā "uzdevumi" ar Classroom joslu telefonā, 390 px (`atteli/91-klase-skolotajs-390.png`).
- 92. attēls. Skolotāja skats kanālā "uzdevumi" ar Classroom joslu un skolotāja nozīmīti biedru joslā datorā, 1440 px (`atteli/92-klase-skolotajs-1440.png`).
- 93. attēls. Logs "Iesniegumi" ar skolēna darbu un vērtējuma formu datorā, 1440 px (`atteli/93-klase-iesniegumi-1440.png`).
- 94. attēls. Skolēna skats ar statusiem telefonā, 390 px (`atteli/94-klase-skolens-390.png`).
- 95. attēls. Skolēna skats ar joslu "Tuvojas termiņš" datorā, 1440 px (`atteli/95-klase-skolens-1440.png`).
- 96. attēls. Skolotāja skats gaišajā režīmā telefonā, 390 px (`atteli/96-klase-skolotajs-gaiss-390.png`).
- 97. attēls. Skolotāja skats gaišajā režīmā datorā, 1440 px (`atteli/97-klase-skolotajs-gaiss-1440.png`).
- 98. attēls. Skolēna skats ar vērtējumu gaišajā režīmā telefonā, 390 px (`atteli/98-klase-skolens-gaiss-390.png`).
- 99. attēls. Skolēna skats ar vērtējumu gaišajā režīmā datorā, 1440 px (`atteli/99-klase-skolens-gaiss-1440.png`).

## 19. Komandas, /help un noformējums ziņās

### Ko tas dod lietotājam
Tukšajā čata laukā ir pelēks teksts "Raksti / lai redzētu komandas". Kad lietotājs ieraksta "/", virs lauka atveras komandu izvēlne ar 7 komandām: `/help`, `/so`, `/kods`, `/gif`, `/emoji`, `/fails` un `/uzlime`. Ar katru nākamo burtu saraksts saīsinās. Komandu izvēlas ar bultiņām un Enter vai Tab, vai ar peli, un Esc izvēlni aizver. Komanda netiek nosūtīta kā ziņa: `/help` atver paneli, `/gif`, `/emoji` un `/uzlime` atver attiecīgo izvēlni, `/fails` atver faila izvēli, `/kods` ieliek tukšu koda bloku, bet `/so` ar jautājumu meklē Stack Overflow.

`/help` (arī `/palīgs` un `/paligs`) atver paneli "Komandas un noformējums", ko redz tikai pats lietotājs. Tajā ir visas komandas ar aprakstu un noformēšanas iespējas: koda bloks ar valodu, kods rindā, treknraksts, saite, pieminēšana, emoji ar `:nosaukums:`, GIF un faila pievienošana. To pašu paneli atver poga "?" padoma rindas galā zem čata lauka un poga "?" pie foruma atbildes formas.

Datorā pie lauka ir poga "Kods" ar figūriekavām. Tā ieliek tukšu koda bloku un noliek kursoru tā iekšā. Ja teksts bija iezīmēts, tas nonāk blokā. Kamēr kursors ir neaizvērtā koda blokā, Enter ieliek jaunu rindu, bet Ctrl+Enter vai Cmd+Enter ziņu nosūta. Tāpēc kodu var rakstīt vairākās rindās, nejauši nenosūtot ziņu pusē.

Ziņās, foruma tēmās un atbildēs tagad strādā noformējums rindā: `kods` kļūst par koda gabalu, `**teksts**` kļūst trekns, adrese ar `http` vai `https` kļūst par saiti, kas atveras jaunā cilnē, un `@segvārds` kļūst par saiti uz profilu.

### Kā tas uzbūvēts
- `lib/chat/commands.ts`: komandu saraksts, `commandQuery` (vai izvēlnei jābūt atvērtai), `matchCommands` un `parseCommand` (komanda pirms sūtīšanas, nezināma komanda paliek parasta ziņa). Tīras funkcijas bez DOM.
- `components/chat/useCommandMenu.tsx`: izvēlne kā `listbox` ar `aria-activedescendant`, tāpēc ekrāna lasītājs nosauc izvēlēto komandu, un fokuss paliek laukā.
- `components/chat/HelpSheet.tsx`: panelis tajā pašā logā `Sheet`, ko lieto emoji un GIF izvēlnes. Piemērus rāda tas pats `RichText`, kas ziņas, tāpēc panelī redzams tieši tas, kas būs čatā.
- `components/chat/Composer.tsx`: komandas, poga "Kods", poga "?", Enter koda blokā. `lib/code/fence.ts` funkcija `isInsideOpenFence` nosaka, vai kursors ir neaizvērtā blokā.
- `lib/code/inline.ts` un `components/code/RichText.tsx`: noformējums rindā. Parsētājs atgriež mezglus, ko React renderē kā elementus, tāpēc HTML no ziņas nekad netiek ievietots lapā. Saitēm atļauti tikai `http:` un `https:`, tām ir `rel="noopener noreferrer nofollow ugc"`. Adrese ar neredzamām formatēšanas zīmēm (arī U+202E) paliek teksts. Adresei ar ne-ASCII resursdatoru (piemēram, kirilicas "а" vārdā "apple") rāda punycode formu, lai redzams, kurp tā ved. Pieminēšana pieņem tikai segvārda zīmes (`a-z`, `0-9`, `_ . -`).
- Datubāze un serveris nav mainīti: komandas apstrādā pārlūks, un ziņas teksts glabājas tāpat kā līdz šim.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 24 un Adriana lēmums 08.12. 09:10 ("`/help` rāda visas komandas un noformēšanas iespējas"). Padoma rindas teksts ir Adriana teksts no 08.12. 09:20. Punkts 16 (čata sīkumi) prasa `/` komandu izvēlni, tā ir izdarīta šeit.

### Kā tas pārbaudīts
- `e2e/komandas.spec.ts`: vietturis, "/" atver 7 komandas, "/he" atstāj tikai `/help`, Enter atver paneli un ziņa netiek nosūtīta, `/paligs` un poga "?" atver to pašu paneli, poga "Kods" ieliek bloku, Enter blokā ieliek rindu, Ctrl+Enter nosūta, bloks ar atpakaļpēdiņām un valodu `js` parādās ar pogu "Kopēt", treknraksts, kods rindā un pieminēšana ar saiti `/u/segvārds`.
- `lib/code/inline.test.ts` (14 vienībtesti): noformējums, kods bez noformējuma iekšā, e-pasts nav pieminēšana, `javascript:` un HTML paliek teksts, bidi zīme, punycode, `ſ` nav segvārda burts, komandu atpazīšana, Enter koda blokā un 20 000 zīmju teksts ar neaizvērtu `**` zem 300 ms.
- `e2e/drosiba.spec.ts`: ļaunas ziņas (HTML, skripti, `javascript:` saite) čatā paliek teksts arī ar jauno noformējumu.
- Aģents `drosibas-audits`: XSS nav, 1 vidējs un 4 zemi. Vidējais (parsētājs 20 000 zīmēm strādāja 22 s) un 2 zemie (bidi un viltus burti saitēs, `ſ` pieminēšanā) izlaboti. Atstāti: brīdinājums pirms ārējas saites (paredzēts punktā 9a privātajām ziņām) un `)` saites beigās.
- Aģents `tekstu-redaktors` pārrakstīja 2 tekstus. Aģents `dizaina-qa` atrada 3 obligātus defektus un 4 gaumes jautājumus, visi izlaboti: logiem vairs nav zilas fokusa kontūras ar 6 px stūri, izvēlētās rindas kontrasts, vietturis vienā rindā, 8 px stūri, apraksti telefonā savā rindā, aizstājvārdi bez dubultiem, izvēlnes augstums līdz pusei ekrāna.

### Attēli
- 100. attēls. Komandu izvēlne pēc "/" telefonā, 390 px (`atteli/100-komandu-izvelne-390.png`).
- 101. attēls. Komandu izvēlne pēc "/" datorā, 1440 px (`atteli/101-komandu-izvelne-1440.png`).
- 102. attēls. Panelis "Komandas un noformējums" telefonā, 390 px (`atteli/102-help-panelis-390.png`).
- 103. attēls. Panelis "Komandas un noformējums" datorā, 1440 px (`atteli/103-help-panelis-1440.png`).
- 104. attēls. Ziņa ar kodu rindā, treknrakstu, koda bloku un saiti telefonā, 390 px (`atteli/104-noformejums-cata-390.png`).
- 105. attēls. Tā pati ziņa datorā ar pogu "Kods" un padoma rindu ar "?", 1440 px (`atteli/105-noformejums-cata-1440.png`).

## 20. Profila kartīte trīs soļos

### Ko tas dod lietotājam
Līdz šim klikšķis uz cilvēka vārda uzreiz atvēra pilnu profila lapu, un lietotājs pazaudēja sarunu, kurā bija. Tagad klikšķis uz vārda vai bildes čatā, grupas biedru sarakstā un foruma tēmā atver mazu kartīti tieši pie klikšķa vietas. Kartītē ir bilde, vārds, vai cilvēks ir tiešsaistē, loma šajā grupā (kapteinis, biedrs, skolotājs vai skolēns), Vaibo+ un administratora zīme, līmenis, apraksts, četras retākās uzlīmes kā nozīmītes un mēnesis, kopš cilvēks ir Vaibo. Apakšā ir pogas "Pievienot draugu" un "Rakstīt", kā arī saite "Atvērt profilu". Privāto ziņu vēl nav (punkts 9a), tāpēc poga "Rakstīt" ir pelēka ar norādi "drīz". Kartīti aizver Esc vai klikšķis ārpus tās.

Klikšķis uz bildes kartītē atver otro soli: vidēju logu līdz 720 px platumā. Tajā ir cilvēka klēpjdatora vāks ar uzlīmēm, apraksts, uzlīmju skaits, apstiprinātie projekti, spēles (to vēl nav, punkts 12) un draugi. Klikšķis uz drauga atver tā paša loga skatu draugam. Trešais solis ir līdzšinējā pilnā lapa `/u/[segvārds]`, uz kuru ved saite "Atvērt profilu". Klikšķis ar Cmd vai Ctrl, kā arī vidējā peles poga atver pilno lapu jaunā cilnē, jo vārds joprojām ir parasta saite.

Telefonā kartīte un logs nav peldoši, bet iebrauc no ekrāna apakšas, tāpat kā pārējie Vaibo logi, un tos var aizvilkt uz leju.

Sava profila labošana tagad notiek pilnā ekrānā adresē `/profils`. Kreisajā pusē ir lauki: bilde, apraksts, vāka krāsa un vāka redaktors. Labajā pusē ir priekšskatījums, kas mainās jau rakstīšanas laikā, pirms saglabāšanas. Tas rāda kartīti un logu tieši tā, kā tos redzēs citi. Slēdzis "Dators / Telefons" pārslēdz priekšskatījumu starp plato skatu un 390 px telefona rāmi.

### Kā tas uzbūvēts
- `lib/profile-card/types.ts`: kopīgie tipi pārlūkam un serverim, nozīmīšu izvēle `pickBadges` (holo, tad retās, tad pirmās), lomas nosaukums `roleLabel`, `isPlainClick` (kad klikšķis atver kartīti, kad saiti) un `placeCard` (kartīte pa labi no vārda, ja neietilpst, pa kreisi, vienmēr ekrāna robežās). `joinedLabel` raksta mēnesi pats, jo Node un pārlūka ICU to rakstīja atšķirīgi, un React ziņoja par hidratācijas kļūdu.
- `lib/data/profile-card.ts`: kartītes un loga dati. Visi vaicājumi iet ar lietotāja sesiju, tāpēc RLS nosaka, ko drīkst redzēt: bloķētājs neredz draugu sarakstu, svešas privātas grupas lomu neredz neviens.
- `app/api/profils/route.ts`: `GET /api/profils?u=segvārds&klubs=grupas-id&skats=karte|logs`. Tikai ienākušiem (viesim 401, tāpat kā lapa `/u/[segvārds]`), parametri pārbaudīti ar `zod`, atbilde netiek kešota.
- `components/profile/UserLink.tsx`: vārds vai bilde kā saite `/u/segvārds`, kas parastā klikšķī atver kartīti. `components/profile/ProfileCardProvider.tsx`: viens kartītes stāvoklis visai lietotnei (`app/(app)/layout.tsx`), kartīte datorā, `Sheet` telefonā un vidējais logs `Sheet` ar jauno izmēru `lg` (720 px). `ProfileClubScope` grupas izkārtojumā pasaka, kurā grupā kartīte atvērta, lai rādītu lomu tieši tajā.
- `components/profile/ProfileViews.tsx`: kartītes un loga saturs. Tos pašus komponentus lieto arī labošanas priekšskatījums, tāpēc priekšskatījums nevar atšķirties no īstā skata.
- `components/profile/ProfileStudio.tsx` un `app/(app)/profils/page.tsx`: labošana pilnā ekrānā. Saglabāšana lieto esošās servera darbības `updateProfile` un `saveCover`. `CoverEditor` dabūja `onChange`, lai priekšskatījums redz vāku vilkšanas laikā. Vecā `ProfileEdit` komponente ir izdzēsta, profila lapā tagad ir poga "Labot profilu".
- Migrācija v23 (`rpc_xp_total`): lapā `/u/[segvārds]` līmenis visiem bija 1, jo funkcija `xp_total` ir pieejama tikai serverim, un kļūda netika parādīta. Jaunā funkcija dod ienākušam lietotājam tikai nopelnīto XP summu, ko līmenis tik un tā atklāj. Atlikumu un XP notikumus tā nerāda.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 25 (Adriana apskate 08.12.: "Profila kartīte trīs soļos kā Discord, ņem uzbūvi, ne izskatu"). Klienta kartītes TL-E0EBB431 prasība par biedru un grupu relācijām: kartīte rāda cilvēka lomu konkrētajā grupā. Noteikums par nepilngadīgajiem: poga "Rakstīt" neatver sarunu, kamēr nav punkta 9a draugu noteikumu.

### Kā tas pārbaudīts
- `e2e/profila-kartite.spec.ts`, 2 testi. Datorā: klikšķis uz vārda čatā atver 320 px kartīti pie vārda, adrese nemainās, Esc aizver; biedru sarakstā klikšķis ārpusē aizver; draugu pieprasījums no kartītes; klikšķis uz bildes atver logu, kas ir platāks par 600 px un šaurāks par 720 px, ar vāku, projektiem, spēlēm un draugiem; "Atvērt profilu" atver `/u/segvārds`; foruma tēmā autora vārds atver kartīti; `/profils` apraksts parādās priekšskatījumā divreiz (kartītē un logā) pirms saglabāšanas, "Telefons" rāmis ir tieši 390 px, saglabātais apraksts redzams paša kartītē; visā testā nav nevienas lapas kļūdas. Telefonā (390 px): kartīte iebrauc no apakšas pilnā platumā, bilde atver logu, Esc aizver, labošanas priekšskatījums telefonā.
- `lib/profile-card/types.test.ts`, 9 vienībtesti: nozīmīšu secība un nemainīts ievads, 4 lomu nosaukumi, klikšķi ar Cmd, Ctrl un vidējo pogu, kartītes vieta pie labās malas, apakšas un šaurā ekrānā, datums Rīgas laikā.
- `supabase/test.sql` tests 171: ienācis lietotājs saņem cita lietotāja nopelnīto XP summu 200 (tēriņš -150 netiek atņemts), `xp_total` tieši joprojām 42501, bez sesijas P0001, viesim 42501.
- Aģents `drosibas-audits`: 0 kritisku, 0 augstu, 2 vidēji, 3 zemi. Abi vidējie izlaboti: kartītē un logā ir poga "Ziņot", maršrutam `/api/profils` ir limits 60 pieprasījumi minūtē. Zemie aprakstīti `drosiba.md`. Viens no tiem bija jau iepriekš: profila kolonnu `discord_id` var nolasīt jebkurš ienācis lietotājs, to labos nākamais kļūdu un drošības cikls.
- Aģents `tekstu-redaktors` pārrakstīja 7 tekstus, piemēram, "Spēļu sadaļa vēl top." un "Profils neielādējās. Pamēģini vēlreiz.". Profila lapas poga "Pieņemt" tagad saucas "Pieņemt draugu", tāpat kā kartītē.
- Aģents `dizaina-qa` atrada 7 obligātus defektus un 3 gaumes jautājumus. Izlaboti 6 obligātie: telefonā apakšējā josla vairs neaizsedz redaktoru, slēdzim un saitei "Atvērt profilu" ir 44 px augstums, priekšskatījumam nav kontūras, slēgtajām vāka krāsām ir slēdzenes zīme pilnā krāsā, telefona ekrānuzņēmumi tiek uzņemti pēc ielādes, un ir gaišā režīma attēli. Telefonā slēdža "Dators / Telefons" nav, jo 390 px ekrānā abi skati ir vienādi. Gaumes jautājumi (vārds loga virsrakstā un saturā, poga "Rakstīt (drīz)", uzlīmju kvadrāti) atstāti: poga "Rakstīt" ir punkta prasībā.

### Attēli
- 106. attēls. Mazā kartīte pie vārda čatā, 1440 px (`atteli/106-profila-kartite-1440.png`).
- 107. attēls. Vidējais logs ar vāku, projektiem, spēlēm un draugiem, 1440 px (`atteli/107-profila-logs-1440.png`).
- 108. attēls. Profila labošana ar priekšskatījumu "Dators", 1440 px (`atteli/108-profila-labosana-dators-1440.png`).
- 109. attēls. Profila labošana ar 390 px rāmi "Telefons", 1440 px (`atteli/109-profila-labosana-telefons-1440.png`).
- 110. attēls. Kartīte telefonā iebrauc no apakšas, 390 px (`atteli/110-profila-kartite-390.png`).
- 111. attēls. Vidējais logs telefonā, 390 px (`atteli/111-profila-logs-390.png`).
- 112. attēls. Profila labošana telefonā, 390 px (`atteli/112-profila-labosana-390.png`).
- 113. attēls. Kartīte gaišajā režīmā telefonā, 390 px (`atteli/113-profila-kartite-gaiss-390.png`).
- 114. attēls. Profila labošana gaišajā režīmā telefonā, 390 px (`atteli/114-profila-labosana-gaiss-390.png`).

## 21. Kļūdu un drošības cikls: profila privātie dati un Google tokenu šifrēšana

### Ko tas dod lietotājam
Lietotājs ārēji izmaiņas neredz, jo visas lapas izskatās un strādā tāpat kā līdz šim. Mainījās tas, ko par lietotāju var uzzināt citi. Līdz šim jebkurš ienācis lietotājs ar pārlūka rīkiem varēja nolasīt cita cilvēka Discord ID, pazīmi "nepilngadīgs", intereses, pēdējā dienas uzdevuma datumu, izvēlēto tēmu un brīdi, kad cilvēks pabeidza pirmo reizi ienākot. Ar Discord ID svešinieks var atrast nepilngadīgā Discord kontu. Tagad šīs ziņas redz tikai pats lietotājs un serveris. Citi redz tikai to, ko rāda profila lapa un kartīte: segvārdu, bildi, aprakstu, vāku, XP, sēriju, Vaibo+, administratora zīmi un reģistrēšanās datumu.

Skolotājiem, kuri piesaista Google Classroom, Google piekļuves atslēgas tagad glabājas šifrētas. Ja kāds nokļūtu pie datubāzes kopijas, atslēgas bez servera šifrēšanas atslēgas nevar izmantot.

### Kā tas uzbūvēts
- Migrācija v24 (`supabase/migrations/20261213020000_v24_profile_columns_core.sql` un `..._rls.sql`): tabulai `profiles` atņemtas tiesības lasīt visas kolonnas, ievietot un dzēst rindas. Lasīt drīkst tikai 11 publiskās kolonnas. Jaunā funkcija `rpc_me()` atgriež tikai paša lietotāja pilno rindu, jo tā strādā ar īpašnieka tiesībām un filtrē pēc `auth.uid()`.
- Migrācija v24b: arī kolonna `interests` ir privāta. Punkts 9b to atvērs kopā ar privātuma iestatījumu.
- `lib/data/me.ts` (`getMe`) un `lib/data/landing.ts` (`landingPath`) tagad sauc `rpc_me`. `landingPath` vairs nepieņem lietotāja ID, tāpēc to nevar nejauši izsaukt citam lietotājam.
- `lib/classroom/seal.ts`: šifrēšana AES-256-GCM ar nejaušu 12 baitu sākuma vektoru. Papildu dati ir lauka nosaukums un lietotāja ID, tāpēc vienas rindas vērtība neatveras citā rindā vai citā laukā. Atslēga ir vides mainīgais `CLASSROOM_TOKEN_KEY`. Maiņas laikā vecā atslēga `CLASSROOM_TOKEN_KEY_OLD` der atvēršanai.
- `lib/classroom/tokens.ts`: saglabājot tokenus šifrē, nolasot atšifrē. Ja atslēgas nav, piesaiste neizdodas un kļūda ir servera žurnālā.
- `.github/workflows/*.yml`: visas GitHub darbības piespraustas pēc commit SHA, lai mainīts tags nevar ienest svešu kodu.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` sadaļa K (kļūdu un drošības cikls) un `CLAUDE.md` noteikums, ka lietotāji ir nepilngadīgi. Klienta kartīte TL-E0EBB431 prasa drošu lietotāju datu glabāšanu. Atradumus iepriekšējos ciklos pierakstīja aģents `drosibas-audits` (`drosiba.md`, Nakts 3 cikls 2 un vakara būves cikls 3).

### Kā tas pārbaudīts
- `supabase/test.sql` tests 172: ienācis lietotājs saņem kļūdu 42501, lasot cita lietotāja 6 privātās kolonnas vai `select *`. Publiskās kolonnas un sava apraksta labošana strādā. `rpc_me` dod tieši vienu rindu ar paša Discord ID, viesim 42501. Ievietot un dzēst profilu nevar. Kopā 172 testi, 0 kļūdu.
- `npm run db:attack`: 407 uzbrukuma mēģinājumi, visi atteikti. Jauni ir 8: 6 privāto kolonnu un `select *` nolasīšana ar uzbrucēja sesiju un `rpc_me`, kas nedrīkst atgriezt svešu rindu.
- `lib/classroom/seal.test.ts`: 11 vienībtesti. Tie pārbauda, ka šifrētajā vērtībā nav tokena teksta, ka divas šifrēšanas dod atšķirīgu rezultātu, ka vērtība neatveras citam lietotājam, ar citu atslēgu, pēc viena baita maiņas un samainītos laukos, un ka vecā atslēga der pēc maiņas.
- `npm run test:e2e`: 47 testi, visi izgāja, tātad ienākšana, pirmās reizes plūsma un profila lapas strādā ar jaunajām tiesībām.
- Aģents `drosibas-audits`: 0 kritisku, 0 augstu, 3 vidēji un 7 zemi. Visi vidējie un 4 zemie izlaboti, pārējie aprakstīti `drosiba.md`.

### Attēli
Saskarne nav mainīta, tāpēc jaunu ekrānuzņēmumu šajā nodaļā nav.

## 22. Ziņas izvēlne ar trim punktiem

### Ko tas dod lietotājam
Katrai ziņai čatā un katrai tēmai un atbildei forumā tagad ir poga ar trim punktiem. Tā atver izvēlni ar darbībām, kas līdz šim nebija iespējamas vai bija izkaisītas pa dažādām pogām. Visiem lietotājiem ir "Atbildēt", "Pārsūtīt", "Kopēt tekstu", "Kopēt saiti", "Saglabāt sev", "Atzīmēt vairākas" un "Ziņot". Savai ziņai lietotājs redz arī "Labot" un "Dzēst". Grupas administratoram papildus ir "Piespraust visiem" un "Noņemt ziņu" pie citu cilvēku ziņām. Datorā izvēlne atveras pie pogas, un to var lietot ar bultiņām, Enter un Esc. Telefonā tā iebrauc no ekrāna apakšas kā pārējie Vaibo logi.

Pārsūtīšana atver kanālu sarakstu, kuros lietotājs drīkst rakstīt. Pārsūtītā ziņa kanālā parādās ar norādi "Pārsūtīts no" un oriģināla autora vārdu. Ja ziņa ir no privātas grupas, sarakstā ir tikai tās pašas grupas kanāli, un logs to pasaka. Foruma tēmu vai atbildi var pārsūtīt uz čatu kā saiti ar virsrakstu.

"Atzīmēt vairākas" ieslēdz atzīmēšanas režīmu. Pie ziņām parādās izvēles rūtiņas, un rakstīšanas lauka vietā ir josla ar pogām "Kopēt", "Pārsūtīt" un "Atcelt". Vienā reizē var atzīmēt līdz 10 ziņām. Kopējot katra ziņa kļūst par rindu ar autora vārdu un laiku.

"Saglabāt sev" ieliek ziņu, tēmu vai atbildi personīgā sarakstā. To atver jaunā poga "Saglabātās" kreisajā joslā vai adrese `/saglabatas`. Sarakstu redz tikai pats lietotājs. Ja saglabātā ziņa vēlāk tiek izdzēsta vai lietotājs zaudē piekļuvi grupai, ieraksts sarakstā paliek ar tekstu, ka tas vairs nav pieejams, un to var noņemt.

Piespraustās ziņas redz visi kanāla lasītāji. Virs čata parādās josla "Piespraustās" ar skaitu un pirmās ziņas sākumu. Klikšķis atver sarakstu ar pogu "Rādīt čatā" un administratoram arī "Atspraust". Kanālā var būt līdz 50 piespraustām ziņām. "Kopēt saiti" dod adresi ar ziņas numuru, un, atverot to, čats aizritina līdz ziņai un uz brīdi to iezīmē.

Savu ziņu labo turpat rindā: Enter saglabā, Esc atceļ. Labotai ziņai, tēmai un atbildei blakus ir "(labots)".

Cikla laikā atrasta un izlabota kļūda, kas bija jau iepriekš: telefonā pieskāriens ziņai neatvēra darbību joslu. Klases `hidden` un `flex` bija vienlaikus, un Tailwind 4 izvēlējās `hidden`.

### Kā tas uzbūvēts
- Migrācija v25 (`supabase/migrations/20261213030000_v25_message_menu_core.sql` un `..._rls.sql`). Ziņām ir jauna kolonna `forwarded_from` ar trigeri `check_message_forward`. Jaunas tabulas ir `channel_pins` (piespraustās ziņas) un `saved_items` (saglabātās ziņas, tēmas un atbildes, katrā rindā tieši viena atsauce). Tēmām un atbildēm ir kolonna `edited_at`, un ir funkcija `rpc_edit_forum_item`. Trigeris `guard_message_forward_update` neļauj citam pārrakstīt ziņas tekstu.
- Migrācijas v25b, v25c un v25d labo kļūdas, ko atrada pārbaudes Supabase: lietotāja ID no JWT, `security definer`, iepriekšējā teksta arhīvs, labošanas ātrums un tiešās tēmu labošanas aizliegums (skat. `drosiba.md`).
- `lib/actions/messages.ts`: servera darbības `editMessage`, `getForwardTargets`, `forwardMessages`, `forwardForumItem`, `toggleSaved`, `setPinned` un `editForumItem`. Tiesības pārbauda datubāze, darbības pārbauda ievadi ar `zod` un dod latviskus kļūdu tekstus.
- `lib/messages/menu.ts`: kopīgie tipi un tīrās funkcijas. `allowedTargets` atstāj privātas grupas ziņai tikai tās pašas grupas kanālus, `messageLink` un `forumLink` veido saites, `copyText` veido vairāku ziņu tekstu, `toggleSelection` maina atzīmēto sarakstu un nepārsniedz 10.
- `components/messages/MessageMenu.tsx` ir izvēlne, ko lieto gan čats, gan forums. `components/messages/ForwardSheet.tsx` ir kanāla izvēle.
- Čatā `ChatView.tsx` sadalīts mazākos failos: `MessageRow.tsx` (rinda un izvēlnes punkti), `MessageContent.tsx` (saturs, ko rāda arī pārsūtītā ziņā), `EditBox.tsx`, `PinnedSheet.tsx` un `SelectionBar.tsx`. `lib/data/chat.ts` ielādē arī piespraustās ziņas, savas saglabātās un pārsūtīto ziņu oriģinālus. Pārlūka tipi pārcelti uz `lib/data/chat-types.ts`.
- Forumā `components/forum/ForumItemMenu.tsx` aizstāj atsevišķās pogas "Dzēst" un "Ziņot" tēmas lapā. `ReportButton` un `DeleteForumItem` dabūja logus bez pogas (`ReportSheet`, `DeleteForumSheet`), lai izvēlne tos var atvērt.
- `app/(app)/saglabatas/page.tsx`, `lib/data/saved.ts` un `components/saved/SavedList.tsx` veido lapu "Saglabātās".

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 26 (Adriana apskate 08.12.). Klienta kartītes TL-E0EBB431 prasības par vairākiem administratoriem un biedru un grupu relācijām: piespraust un noņemt citu ziņas var tikai grupas administrators. Noteikums par nepilngadīgajiem: "Ziņot" ir pie katras ziņas, arī pārsūtītas, un ziņojums attiecas uz oriģinālu. Privātas grupas saturs neiziet ārpus grupas. Privāto ziņu vēl nav (punkts 9a), tāpēc izvēlne pagaidām ir čatā un forumā.

### Kā tas pārbaudīts
- `e2e/zinas-izvelne.spec.ts`. Tests sūta 2 ziņas un pārbauda, ka izvēlnē ir 9 darbības un fokuss ir uz pirmās. Tālāk tas labo ziņu un pēc pārlādes redz "(labots)". Tas piesprauž ziņu un pēc pārlādes redz joslu "Piespraustās: 1" un sarakstu. Tas saglabā ziņu un lapā "Saglabātās" ar saiti "Atvērt" nonāk pie iezīmētas ziņas. Tas pārsūta ziņu uz galvenās grupas čatu un redz "Pārsūtīts no". Beigās tas atzīmē 2 ziņas un pārsūta tās kopā.
- `lib/messages/menu.test.ts`, 5 vienībtesti: privātas grupas kanālu filtrs, saites, vairāku ziņu kopēšana, atzīmēšanas limits un tas, ka sākotnējais saraksts netiek mainīts.
- `supabase/test.sql` testi 173 līdz 177. Svešu saglabāto sarakstu nevar nolasīt. Piespraust var tikai administrators, un 51. piespraudums tiek atteikts. Privātas grupas ziņa netiek uz citu grupu. Administrators nevar pārrakstīt svešu tekstu. Foruma labošana strādā tikai savam ierakstam. Tests 120 pārbauda labojuma arhīvu.
- `npm run db:attack` uz Supabase: 421 mēģinājums, visi izturēti, no tiem 14 jauni.
- Aģents `drosibas-audits` atrada 0 kritisku, 1 augstu, 3 vidējas un 4 zemas problēmas. Augstā un visas vidējās ir izlabotas, 2 zemās arī. Sīkāk `drosiba.md`.
- Aģents `tekstu-redaktors` izlaboja 6 tekstus. Piemēram, "Nokopētas 1 ziņas." tagad ir "Nokopēta 1 ziņa.", un "Neizdevās nokopēt." tagad ir "Pārlūks neļāva kopēt. Iezīmē tekstu un spied Ctrl+C.".

### Attēli
- 115. attēls. Ziņas izvēlne telefonā, 390 px (`atteli/115-zinas-izvelne-390.png`).
- 116. attēls. Ziņas izvēlne datorā, 1440 px (`atteli/116-zinas-izvelne-1440.png`).
- 117. attēls. Pārsūtīšanas logs telefonā, 390 px (`atteli/117-parsutit-390.png`).
- 118. attēls. Pārsūtīšanas logs datorā, 1440 px (`atteli/118-parsutit-1440.png`).
- 119. attēls. Piespraustās ziņas telefonā, 390 px (`atteli/119-piespraustas-390.png`).
- 120. attēls. Piespraustās ziņas datorā, 1440 px (`atteli/120-piespraustas-1440.png`).
- 121. attēls. Lapa "Saglabātās" telefonā, 390 px (`atteli/121-saglabatas-390.png`).
- 122. attēls. Lapa "Saglabātās" datorā, 1440 px (`atteli/122-saglabatas-1440.png`).
- 123. attēls. Izvēlne foruma tēmā telefonā, 390 px (`atteli/123-foruma-izvelne-390.png`).
- 124. attēls. Izvēlne foruma tēmā datorā, 1440 px (`atteli/124-foruma-izvelne-1440.png`).

## 23. Failu skatītājs vietnē

### Ko tas dara lietotājam
Klikšķis uz pielikuma čatā, foruma tēmā, atbildē vai uzdevumā vairs neatver failu jaunā cilnē un nesāk lejupielādi. Tā vietā virs lapas atveras skatītājs. Datorā tas ir plats logs līdz 1024 px, telefonā tas iebrauc no apakšas. Logu aizver ar Esc, ar krustiņu, ar klikšķi ārpusē vai, telefonā, pavelkot to uz leju.

Skatītājs saprot sešus failu veidus. Attēlu var tuvināt ar pogām līdz 400% vai ar klikšķi uz attēla. PDF parāda visas lapas pēc kārtas, līdz 30 lapām. Markdown failu, piemēram `README.md`, rāda kā noformētu tekstu ar virsrakstiem, sarakstiem, tabulām un koda blokiem. Teksta un koda failus rāda ar krāsainu izcelšanu un pogu "Kopēt". Video un audio failus var atskaņot turpat. Augšā vienmēr ir faila izmērs un pogas "Atvērt jaunā cilnē" un "Lejupielādēt".

Čatā tagad var sūtīt arī video (MP4, WebM) un audio (MP3, OGG, WAV) līdz 10 MB. Ja telefons failā ierakstījis atrašanās vietu, serveris failu nepieņem un pasaka, kā to novērst. ZIP failu skatītājs neatver, to var tikai lejupielādēt.

Cikla laikā izlabota kļūda, kas bija jau iepriekš visos koda blokos: izcelšana iekrāsoja daļu no latviskiem vārdiem, piemēram `in` vārdā `mēģinājumi`. Bibliotēka `highlight.js` vārda robežu nosaka tikai pēc latīņu burtiem. Tagad `lib/code/highlight.ts` noņem iekrāsojumu, ja tam blakus ir jebkurš burts.

### Kā tas uzbūvēts
- `components/files/FileViewer.tsx` ir skatītāja logs. Tas lieto esošo `Sheet` ar jaunu izmēru `xl`. Pēc faila veida tas izvēlas vienu no skatiem mapē `components/files/viewers/`.
- `ImagePreview.tsx` rāda attēlu ar tuvināšanu (100%, 150%, 200%, 300%, 400%). `TextPreview.tsx` ielādē teksta failu un rāda to ar `CodeBlock` vai `MarkdownView`. `PdfPreview.tsx` zīmē PDF lapas uz `canvas` ar bibliotēku `pdfjs-dist` (Apache-2.0), kas strādā savā Web Worker. `useFileContent.ts` ielādē failu no parakstītās saites.
- `MarkdownView.tsx` lieto `react-markdown` un `remark-gfm` (abas MIT). HTML no faila netiek ievietots lapā, tas ir redzams kā teksts. Saites drīkst būt tikai `https` un `mailto`. Uzdevumu saraksta rūtiņas ir ikonas. Attēli no svešiem serveriem netiek ielādēti, to vietā ir saite.
- Teksta un PDF skats ielādējas tikai tad, kad skatītāju atver (`next/dynamic`). Tāpēc lapas sākotnējā ielāde nekļūst smagāka.
- `lib/files/preview.ts` satur tīrās funkcijas: `previewKind` izvēlas skatu pēc servera noteiktā tipa un paplašinājuma, `languageFor` izvēlas izcelšanas valodu, `downloadUrl` no skatīšanās saites izveido lejupielādes saiti, `safeMarkdownHref` pārbauda saites.
- `lib/files/media-meta.ts` funkcija `hasLocationData` meklē koordinātas video un audio failos (MP4 atomi `©xyz` un `loci`, Apple atslēga un XMP `exif:GPS`). `lib/actions/files.ts` šādu failu atsaka.
- `lib/files/attachment.ts` paraksta vienu saiti skatīšanai. Agrāk ne-attēliem saite bija tikai lejupielādei.
- `lib/files/inspect.ts` atpazīst video un audio pēc pirmajiem baitiem (`ftyp`, WebM galva, `OggS`, `RIFF WAVE`, `ID3` vai MP3 kadrs). Paziņojums par neatļautu tipu tagad ir vienā vietā (`FILE_TYPE_ERROR`).
- Migrācija v26 (`supabase/migrations/20261213040000_v26_media_files_core.sql` un `..._rls.sql`) papildina tabulas `attachments` tipu noteikumu un Storage spaiņa `attachments` atļauto tipu sarakstu ar 5 video un audio tipiem. HTML un SVG joprojām nav atļauti.
- `lib/security-headers.ts`: CSP papildināts ar `media-src`, lai video un audio var ielādēt no Supabase Storage. `frame-src` un `object-src` paliek `'none'`.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 27 (Adriana apskate 08.12.). Adriana mērķis, lai Vaibo aizstāj daļu GitHub: projekta `README.md` un kodu var izlasīt turpat čatā. Noteikums par nepilngadīgajiem: skatītājs neizpilda skriptus no failiem, un privātās grupas faili joprojām ir pieejami tikai ar parakstītu saiti, ko izsniedz grupas biedram.

### Kā tas pārbaudīts
- `e2e/failu-skatitajs.spec.ts`. Tests augšupielādē 5 failus īstā Supabase Storage un katru atver skatītājā. `README.md` ir virsraksts, tabula un koda bloks. Tajā pašā failā ir `<script>`, `<img onerror>` un `javascript:` saite: tests pārbauda, ka skatītājā nav neviena `script` un `img` elementa, ka saite nav spiežama un ka skripts nav izpildījies. `main.py` ir izcelts kods ar "Kopēt", un lejupielādes saitē ir faila nosaukums. `foto.png` tuvinās uz 150%. `darbs.pdf` parāda "1 lapa" un uzzīmētu tekstu uz `canvas`. `index.html` ir kods, nevis lapa.
- `lib/files/preview.test.ts`, 4 vienībtesti: skata izvēle, valoda, lejupielādes saite un bīstamas saites. `lib/files/inspect.test.ts` papildināts ar 3 testiem video un audio atpazīšanai un koordinātām. `lib/code/highlight.test.ts`, 3 testi latviešu vārdu izcelšanai.
- `supabase/test.sql` tests 178: 5 jaunie tipi tiek pieņemti, `text/html` un `image/svg+xml` tiek atteikti.

### Attēli
- 125. attēls. `README.md` skatītājā telefonā, 390 px (`atteli/125-skatitajs-markdown-390.png`).
- 126. attēls. `README.md` skatītājā datorā, 1440 px (`atteli/126-skatitajs-markdown-1440.png`).
- 127. attēls. Python fails ar izcelšanu telefonā, 390 px (`atteli/127-skatitajs-kods-390.png`).
- 128. attēls. Python fails ar izcelšanu datorā, 1440 px (`atteli/128-skatitajs-kods-1440.png`).
- 129. attēls. Tuvināts attēls telefonā, 390 px (`atteli/129-skatitajs-attels-390.png`).
- 130. attēls. Tuvināts attēls datorā, 1440 px (`atteli/130-skatitajs-attels-1440.png`).
- 131. attēls. PDF fails telefonā, 390 px (`atteli/131-skatitajs-pdf-390.png`).
- 132. attēls. PDF fails datorā, 1440 px (`atteli/132-skatitajs-pdf-1440.png`).
- 133. attēls. `README.md` gaišajā režīmā telefonā, 390 px (`atteli/133-skatitajs-markdown-gaiss-390.png`).
- 134. attēls. `README.md` gaišajā režīmā datorā, 1440 px (`atteli/134-skatitajs-markdown-gaiss-1440.png`).
- 135. attēls. PDF fails gaišajā režīmā telefonā, 390 px (`atteli/135-skatitajs-pdf-gaiss-390.png`).
- 136. attēls. PDF fails gaišajā režīmā datorā, 1440 px (`atteli/136-skatitajs-pdf-gaiss-1440.png`).

## 24. Kļūdu un drošības cikls: īsākas failu saites, ātruma limits izvēlnei un ļauni ievaddati

### Ko tas dod lietotājam
Lietotājs ārēji gandrīz neko jaunu neredz. Faili čatā, forumā un uzdevumos atveras tāpat kā līdz šim. Mainījās tas, cik ilgi derīga ir faila saite. Līdz šim saite bija derīga 6 stundas, un ar nokopētu saiti privātas grupas failu varēja atvērt arī cilvēks bez konta. Tagad saite ir derīga 15 minūtes. Ja čats ir atvērts ilgāk, lietotne pirms faila atvēršanas paprasa jaunu saiti, un lietotājs to nemana. Ja lietotājs ir izņemts no grupas vai fails ir izdzēsts, jaunu saiti vairs neizsniedz, un pie faila parādās teksts "Šis fails vairs nav pieejams."

Ziņas izvēlnē "Saglabāt sev" un "Piespraust visiem" tagad ir minūtes limits: 30 saglabāšanas un 60 piespraušanas minūtē vienam lietotājam. Parasts lietotājs to nesasniedz. Limits aptur skriptu, kas bezgalīgi piesprauž un atsprauž ziņu un ar to sūta reāllaika notikumus visiem kanāla biedriem.

Izlabotas arī 2 kļūdas, ko lietotājs varēja redzēt. Emoji reakcija, kas vēl nebija saglabāta, pazuda, ja lietotājs uzreiz pārlādēja lapu. Tagad poga zina, ka ieraksts vēl iet uz serveri (`aria-busy`). Ziņas izvēlne ar trim punktiem dažreiz aizvērās uzreiz pēc atvēršanas, jo fokuss uz pirmo punktu paritināja čatu, un ritināšana izvēlni aizver.

### Kā tas uzbūvēts
- `lib/files/signed-url.ts`: konstante `SIGNED_TTL_S` (15 minūtes) un funkcija `isStale`, kas no saites `token` nolasa beigu laiku un saiti uzskata par novecojušu minūti pirms beigām.
- `components/files/useFreshUrl.ts`: āķis, kas novecojušu saiti paraksta no jauna ar pārlūka Supabase klientu. Storage politika tāpēc pārbauda lietotāja tiesības vēlreiz. Pogas "Atvērt jaunā cilnē" un "Lejupielādēt" vispirms dabū jaunu saiti un tikai tad atver failu.
- `components/files/AttachmentView.tsx` un `FileViewer.tsx` lieto šo āķi. `lib/files/attachment.ts` serverī paraksta saites uz 15 minūtēm.
- Migrācija v27 (`supabase/migrations/20261213050000_v27_menu_rate_limit_core.sql` un `..._rls.sql`): tabula `menu_action_log` (pārlūkam nav tiesību, RLS bez politikām) un funkcija `vaibo_menu_rate_check`. Trigeri `check_saved_item` un `check_channel_pin` to izsauc. Atteikts mēģinājums atceļ visu ievietošanu, tāpēc tas limitā neskaitās. Žurnāls glabā tikai pēdējās 10 minūtes. Migrācija v27b pēc audita slēdz profila rindu ar `for no key update`, lai saglabāšana nenonāk strupceļā ar citām transakcijām.
- `components/emoji/EmojiReactions.tsx` un `components/chat/ChatView.tsx`: pagaidu reakcijai ir priedēklis `tmp-`, un poga rāda `aria-busy`, kamēr serveris nav atbildējis.
- `components/messages/MessageMenu.tsx`: fokuss uz pirmo punktu ar `preventScroll`.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` sadaļa K: ātruma ierobežojumi, ļauni ievaddati un lomu gājiens jaunajām funkcijām (punkti 24 līdz 27). `CLAUDE.md` noteikums, ka lietotāji ir nepilngadīgi, tāpēc privātas grupas faili nedrīkst būt atverami ar ilgi derīgu saiti. Vidējo atradumu par 6 stundu saiti pierakstīja aģents `drosibas-audits` iepriekšējā ciklā (`drosiba.md`, Nakts 3 cikls 5).

### Kā tas pārbaudīts
- `e2e/launi-ievaddati.spec.ts` (jauns): divi lietotāji un jauna grupa. Čatā sūta HTML, `<script>`, `javascript:` saites, 5000 zīmes, U+202E, nulles platuma zīmes un 200 emoji. Visas ziņas ir teksts, skripts neizpildās, un 390 px platumā nav horizontālas ritjoslas. Tests pārsūta, saglabā un piesprauž ziņu ar HTML, augšupielādē failu ar HTML nosaukumu un ieraksta HTML profila aprakstā. Biedrs izvēlnē neredz "Piespraust visiem", "Labot" un "Dzēst" svešai ziņai, viesis neredz grupas čatu un darbību pogas.
- `e2e/failu-skatitajs.spec.ts`: saite derīga ne ilgāk par 16 minūtēm. Pārlūka pulkstenis tiek pagriezts 20 minūtes uz priekšu, un, atverot failu, lietotne paraksta jaunu saiti.
- `e2e/emoji.spec.ts`: pirms pārlādes tests gaida, līdz reakcijas pogai ir `aria-busy="false"`.
- `lib/files/signed-url.test.ts`: 5 vienībtesti beigu laika nolasīšanai un novecojušas saites atpazīšanai.
- `supabase/test.sql` testi 179 līdz 181: 31. saglabāšana un 61. piespraušana minūtē tiek atteikta, atteiktā rinda netiek ievietota, pārlūks nevar nolasīt žurnālu un izsaukt palīgfunkciju. Kopā 181 tests, 0 kļūdu.
- `npm run db:attack`: 425 mēģinājumi, visi atteikti. Jauni ir 4: žurnāla nolasīšana, palīgfunkcijas izsaukšana, saglabāšanas cikls un piespraušanas cikls.

### Attēli
Saskarne nav mainīta, tāpēc jaunu ekrānuzņēmumu šajā nodaļā nav. Teksts "Šis fails vairs nav pieejams." parādās tikai tad, ja piekļuve failam ir atņemta.

## 25. Projekta lapa ar cilni "Kods"

### Ko tas dod lietotājam
Katram projektam tagad ir sava lapa `/projekts/<id>`. Uz to ved projekta nosaukums kartītē un poga "Kods". Lapā ir autors, grupa, poga "Atvērt GitHub", demo saite, "Ziņot" un divas cilnes: "Par projektu" un "Kods".

Cilnē "Kods" lietotājs lasa projekta kodu, neizejot no Vaibo. Kreisajā pusē ir failu koks ar mapēm, labajā pusē atvērtais fails. Ja fails nav izvēlēts, rāda `README.md` kā noformētu tekstu ar virsrakstiem, tabulām un koda blokiem. Koda failiem ir krāsu izcelšana un rindu numuri. Klikšķis uz rindas numura iezīmē rindu un ieliek adresē `#L12`, tāpēc saiti uz konkrētu rindu var nosūtīt draugam čatā. Telefonā failu koks ir atverams saraksts virs faila.

Ja repozitorijs ir privāts vai neeksistē, lapa to pasaka un iesaka publisku repozitoriju. Attēliem un citiem bināriem failiem un failiem virs 300 KB ir paskaidrojums un saite uz GitHub. Gaidošu projektu redz tikai autors, citiem tā lapa ir 404.

### Kā tas uzbūvēts
- `app/(app)/projekts/[id]/page.tsx`: lapa. Cilne un fails nāk no adreses (`?cilne=kods&fails=src/game.js`), tāpēc katru stāvokli var atvērt ar saiti un pārlūka "Atpakaļ" strādā.
- `lib/data/ships.ts` `getShip`: apstiprināts projekts no skata `public_ships` (visiem) vai paša gaidošs projekts no `ships` (RLS).
- `lib/github/parse.ts`: tīras funkcijas. `parseRepoUrl` pieņem tikai `https://github.com/īpašnieks/repozitorijs`. `safeRepoPath` atsaka `..`, sākuma `/`, vadības zīmes un ceļus virs 400 zīmēm. `buildTree` būvē koku ar mapēm pirms failiem. `splitHighlightedLines` sadala izcelto kodu pa rindām tā, ka katra rinda ir pilnīgs HTML.
- `lib/github/client.ts`: servera pieprasījumi tikai uz `api.github.com` (repozitorija dati un koks) un `raw.githubusercontent.com` (faila teksts). Next datu kešs 10 minūtes, taimauts 8 s. Bez atslēgas GitHub atļauj 60 pieprasījumus stundā, ar `GITHUB_API_TOKEN` 5000. Faila teksts nāk no `raw.githubusercontent.com`, kas GitHub API limitā neskaitās.
- Ātruma limits: 40 cilnes "Kods" atvērumi minūtē vienam lietotājam vai IP adresei (`lib/rate-limit.ts`).
- `components/ships/ProjectCode.tsx`, `RepoTree.tsx`, `CodeLines.tsx`: koks ar `<details>` mapēm, kods tiek izcelts serverī ar `highlight.js`, rindas iezīmē CSS `:target`. Pārlūkam JavaScript šai cilnei nav vajadzīgs, izņemot README skatu.
- README rāda tas pats `MarkdownView` kā failu skatītājs (punkts 27): HTML ir teksts, saites tikai `https` un `mailto`, attēli netiek ielādēti no svešiem serveriem.
- `lib/github/fixtures.ts`: makets e2e testiem (`GITHUB_MOCK=1`), produkcijā tas neieslēdzas.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 28 (Adriana apskate 08.12.): projekta kods turpat projektā, failu koks, izcelts kods, README kā noformēts teksts, saite uz rindu, kešs 10 minūtes, ātruma limits un poga "Atvērt GitHub". Adriana mērķis ir, lai Vaibo aizstāj daļu GitHub skolēnu ikdienā.

### Kā tas pārbaudīts
- `e2e/projekta-kods.spec.ts`: autors iesniedz 2 projektus, vienu apstiprina datubāzē. No kartītes "Kods" atveras cilne ar README: virsraksts un tabula ir redzami, `<script>` no README ir teksts, `javascript:` saite nav spiežama, `window.__xss` paliek tukšs. Kokā atver `src/game.js`, kods ir izcelts, saite "Atvērt GitHub" ved uz pareizo failu. Klikšķis uz 13. rindas ieliek `#L13` un iezīmē rindu, saite ar `#L9` atver failu ar iezīmētu 9. rindu. Binārs fails, ceļš ar `..` un neesošs fails rāda kļūdu. Repozitorijs, kas nav atrasts, rāda saprotamu kļūdu. Viesis telefonā redz apstiprināta projekta README un failu sarakstu, gaidoša projekta lapa viesim ir 404. 390 px platumā nav horizontālas ritjoslas.
- `lib/github/parse.test.ts`: 5 vienībtesti (adreses, ceļi, koks, README, rindu sadalīšana).
- Aģenti: `drosibas-audits` 0 kritisku, 0 augstu, 2 vidēji (abi izlaboti), 5 zemi (`drosiba.md`). `tekstu-redaktors` 33 teksti, 1 mainīts. `dizaina-qa` 7 obligāti defekti, visi izlaboti, un 1 no 3 ieteikumiem.

### Attēli
- 137. attēls. Projekta README cilnē "Kods" telefonā, 390 px (`atteli/137-projekts-readme-390.png`).
- 138. attēls. Projekta README ar failu koku datorā, 1440 px (`atteli/138-projekts-readme-1440.png`).
- 139. attēls. Fails `src/game.js` ar iezīmētu 9. rindu telefonā, 390 px (`atteli/139-projekts-kods-390.png`).
- 140. attēls. Fails `src/game.js` ar iezīmētu 9. rindu datorā, 1440 px (`atteli/140-projekts-kods-1440.png`).
- 141. attēls. Repozitorijs nav atrasts, telefonā, 390 px (`atteli/141-projekts-privats-390.png`).
- 142. attēls. Repozitorijs nav atrasts, datorā, 1440 px (`atteli/142-projekts-privats-1440.png`).

## 26. Viens galvenais forums

### Ko tas dod lietotājam
Vaibo tagad ir viens forums visām grupām. Tas atrodas galvenajā grupā Vaibo, un to atver poga "Forums" kreisajā joslā datorā un apakšējā joslā telefonā. Saite lapu ielādē jau iepriekš, tāpēc forums atveras bez ielādes skata. Vidū ir tēmu plūsma ar balsīm, atbilžu skaitu, autoru, laiku un birkām. Augšā ir trīs kārtošanas veidi: "Jaunākās", "Populārākās" un "Neatbildētās". Datorā labajā pusē ir 5 šī mēneša populārākās tēmas un grupu birku saraksts. Telefonā grupu birkas ir rindā virs plūsmas.

Birkas ir divu veidu. Tēmu birkas ("jautājums", "palīdzība", "projekts" un citas) bija jau iepriekš. Grupu birkas ir jaunas: katrai grupai ir sava birka, piemēram `#game-jam-lv`, un tā ir grupas krāsā. Filtrā var izvēlēties vairākas birkas, un plūsma rāda tēmas, kurām ir visas izvēlētās birkas. Izvēlētās birkas ir redzamas virs plūsmas, katru var noņemt ar krustiņu, un "Notīrīt" noņem visas. Filtrs ir adresē (`?grupa=vtdt-web&birka=jautājums`), tāpēc to var nosūtīt draugam.

Grupas lapā kanāls "forums" atver galveno forumu ar šīs grupas birku. Jaunas tēmas formā lietotājs var pielikt līdz 3 savu grupu birkām. Forma vienmēr pasaka, ka tēma būs publiska. Ja izvēlēta privātas grupas birka, forma to pasaka atsevišķi: grupa ir privāta, bet tēma tik un tā būs publiska. Grupas administrators labajā joslā var izveidot jaunu birku savai grupai, ne vairāk kā 3 vienai grupai. Forumu moderē tikai globālie administratori.

Vecās adreses strādā. `/g/<grupa>/forums` pāradresē uz `/g/vaibo/forums?grupa=<grupas birka>`, un `/g/<grupa>/forums/<tēmas id>` pāradresē uz to pašu tēmu galvenajā forumā, jo tēmas ID nemainās.

### Kā tas uzbūvēts
- Migrācija v28 (`supabase/migrations/20261213060000_v28_main_forum_core.sql` un `..._060100_v28_main_forum_rls.sql`).
- Tabula `club_tags`: grupas birka (`slug`, `name`, `club_id`). Trigeris `check_club_tag` atļauj ne vairāk kā 3 birkas grupai, un galvenajai grupai birku nav.
- Tabula `post_club_tags`: tēmas un grupas birkas saite, ne vairāk kā 3 tēmai. Pārlūks tajā neraksta.
- `rpc_set_post_club_tags(p_post, p_tags)`: aizstāj tēmas grupu birkas. Drīkst tēmas autors vai globālais administrators, un katrai birkai zvanītājam jābūt tās grupas biedram.
- `rpc_create_club_tag(p_club, p_slug, p_name)`: jauna birka, tikai šīs grupas administratoram vai globālajam administratoram.
- `create_club_defaults`: jaunai grupai foruma kanāls vairs netiek veidots, toties tiek izveidota grupas birka ar grupas adreses vārdu. `guard_channel_kind` neļauj veidot foruma kanālu ārpus galvenās grupas. `set_post_channel` neļauj likt tēmu ārpus galvenā foruma.
- `vaibo_move_forum_to_main()`: pārcēla visas 60 tēmas uz galveno forumu ar savas grupas birku un izdzēsa 8 grupu foruma kanālus. Privātas grupas tēma, kas nav demo, tiktu pārcelta paslēpta, lai to nepublicētu bez autora ziņas. Tādu bija 0.
- Skats `public_posts` ieguva kolonnas `club_tags` un `club_tag_slugs`. Jauns skats `public_club_tags` ar tēmu skaitu. Privātas grupas birka tajā ir redzama tikai tad, ja tai ir vismaz 1 tēma.
- `lib/forum-filter.ts`: tīras funkcijas adreses filtram (kārtošana, līdz 5 birkām un 5 grupām, nezināmas vērtības tiek izmestas).
- `lib/data/forum.ts`: `getForumFeed`, `getForumSidebar`, `getMyGroupTags`, `getForumHref`. Plūsma visiem lasa skatu `public_posts`, jo galvenais forums ir publisks.
- Komponentes: `components/club/views/ForumChannel.tsx` (plūsma), `components/forum/ForumSidebar.tsx`, `GroupTagChip.tsx`, `NewClubTagForm.tsx`, `NewTopicButton.tsx` (grupu birkas un piezīme par publisku tēmu), `components/shell/ChannelList.tsx` (grupas "forums" saite), `ServerRail.tsx` un `MobileBar.tsx` ("Forums").

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 29 (Adriana apskate 08.12.): forums tikai galvenajā grupā, esošās tēmas pārceltas ar grupas birku, vecās adreses pāradresētas, "Forums" galvenajā navigācijā, Reddit sākumlapas uzbūve, vairāku birku filtrs, grupas birku pieliek biedrs un veido administrators, moderē globālie administratori, tēma vienmēr publiska. Klienta kartītē TL-E0EBB431 tas atbalsta prasību par vairākiem administratoriem un grupu relācijām.

### Kā tas pārbaudīts
- `e2e/galvenais-forums.spec.ts`: lietotājs grupā `vtdt-web` redz, ka kanāls "forums" ved uz galveno forumu ar grupas birku. Vecā grupas foruma adrese pāradresē. Jaunas tēmas formā grupas birka jau ir atzīmēta un piezīme saka, ka tēma būs publiska. Pēc publicēšanas tēmai ir birka `#vtdt-web`, un vecā tēmas adrese ved uz to pašu tēmu. Filtrs ar grupas birku un "jautājums" tēmu atrod, ar "projekts" vairs neatrod. "Neatbildētās" rāda jauno tēmu. Poga "Forums" kreisajā un apakšējā joslā atver forumu, viesis redz tēmu un pogas "Jauna tēma" viņam nav.
- `lib/forum-filter.test.ts`: 7 vienībtesti adreses filtram, arī ļaunām vērtībām.
- `supabase/test.sql` testi 181 līdz 189: birku limiti, tiesības, tēma tikai galvenajā forumā, jauna grupa, pārcelšana, skati, demo dzēšana. Vecie testi pārrakstīti galvenajam forumam (sīkāk PROGRESS.md).
- `scripts/attack/cases-forum.ts`: 10 uzbrukumi (tiešs ieraksts `post_club_tags`, sveša tēma, svešas un privātas grupas birka, birkas veidošana bez administratora tiesībām).
- Pārrakstīti e2e testi: `moderesana.spec.ts` (grupas kapteinis galvenajā forumā svešu tēmu un atbildi dzēst nevar, globālais administrators var), `lomas.spec.ts`, `emoji.spec.ts`, `gif.spec.ts`, `profila-kartite.spec.ts`, `launi-ievaddati.spec.ts`.

### Attēli
- 143. attēls. Galvenā foruma plūsma telefonā, 390 px (`atteli/143-forums-plusma-390.png`).
- 144. attēls. Galvenā foruma plūsma ar labo joslu datorā, 1440 px (`atteli/144-forums-plusma-1440.png`).
- 145. attēls. Filtrs ar grupas birku un tēmas birku telefonā, 390 px (`atteli/145-forums-filtrs-390.png`).
- 146. attēls. Filtrs ar grupas birku un tēmas birku datorā, 1440 px (`atteli/146-forums-filtrs-1440.png`).
- 147. attēls. Jaunas tēmas forma ar grupas birku un piezīmi par publisku tēmu telefonā, 390 px (`atteli/147-forums-jauna-tema-390.png`).
- 148. attēls. Jaunas tēmas forma datorā, 1440 px (`atteli/148-forums-jauna-tema-1440.png`).
- 149. attēls. Galvenā foruma plūsma gaišajā režīmā telefonā, 390 px (`atteli/149-forums-plusma-gaiss-390.png`).
- 150. attēls. Galvenā foruma plūsma gaišajā režīmā datorā, 1440 px (`atteli/150-forums-plusma-gaiss-1440.png`).
- 151. attēls. Jaunas tēmas forma gaišajā režīmā telefonā, 390 px (`atteli/151-forums-jauna-tema-gaiss-390.png`).
- 152. attēls. Jaunas tēmas forma gaišajā režīmā datorā, 1440 px (`atteli/152-forums-jauna-tema-gaiss-1440.png`).

Attēlus uzņem `scripts/docs/forum-screens.ts` ar demo tēmām, bez testa datiem.

## 27. Kļūdu un drošības cikls: grupas birku dzēšana un Storage dzēšanas pārbaude

### Ko tas dod lietotājam
Grupas administrators galvenajā forumā atver "Pārvaldīt birkas" un redz savas grupas birkas. Katrai birkai ir miskastes poga. Pēc apstiprinājuma birka pazūd, bet tēmas paliek forumā, tikai bez šīs birkas. Pēdējo grupas birku dzēst nevar, un zem saraksta ir rakstīts "Vismaz vienai birkai jāpaliek.". Ja grupai jau ir 3 birkas, jaunas birkas formas vietā ir teksts, ka vispirms kāda jāizdzēš. Globālais administrators var pārvaldīt jebkuras grupas birkas, tāpēc nepiedienīgu birku var noņemt bez SQL.

Datorā pārvaldība ir labajā joslā. Telefonā labās joslas nav, tāpēc tā pati pārvaldība ir zem tēmu plūsmas. Iepriekšējā ciklā telefonā birku izveidot nevarēja vispār, šajā ciklā tas ir izlabots.

### Kā tas uzbūvēts
- Migrācija v29 (`supabase/migrations/20261213070000_v29_club_tag_delete_core.sql` un `..._070100_v29_club_tag_delete_rls.sql`), uzlikta Supabase.
- `vaibo_delete_club_tag(p_user, p_tag)`: pārbauda lietotāju, birku, tiesības (grupas administrators vai globālais administrators), bloķē grupas rindu un atsaka, ja birka ir pēdējā. Saites `post_club_tags` izdzēš ārējā atslēga ar `on delete cascade`.
- `rpc_delete_club_tag(p_tag)`: pārlūka ieeja, lietotājs vienmēr ir `auth.uid()`. Izsaukt drīkst tikai ienākuši lietotāji.
- `lib/actions/forum.ts`: servera darbība `deleteClubTag`. `lib/data/forum.ts`: `getAdminClubsForTags` tagad atgriež grupas ar birkām, globālajam administratoram visas grupas (līdz 50).
- Komponentes: `components/forum/NewClubTagForm.tsx` (saraksts, dzēšana, jauna birka), `components/forum/DeleteClubTagButton.tsx` (apstiprinājuma logs), `components/club/views/ForumChannel.tsx` (pārvaldība telefonā).
- Uzbrukumu skripts: `scripts/attack/check.ts` funkcija `storageDeleteBlocked` pārbauda Storage dzēšanu pēc tabulas `storage.objects`. Agrāk pārejoša API kļūda izskatījās pēc izdzēsta faila.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` sadaļa K (kļūdu un drošības cikls): lomu gājiens jaunajai funkcijai 390 un 1440 px, ļauni ievaddati birkas nosaukumā, `db:attack` pārbaude, `npm audit` un atslēgu meklēšana. Cikla 8 piezīme "birkām nav dzēšanas". Nemaināmais noteikums par nepilngadīgiem lietotājiem: publisku nepiedienīgu birku var noņemt administrators.

### Kā tas pārbaudīts
- `e2e/birku-parvaldiba.spec.ts`: grupas administrators izveido grupu, vienīgās birkas dzēšanas poga nav aktīva, birka ar HTML nosaukumu tiek rādīta kā teksts, pie 3 birkām forma pazūd, dzēšana ar apstiprinājumu darbojas datorā un telefonā, parasts biedrs pārvaldību neredz.
- `supabase/test.sql` 192 (tiesības, pēdējā birka, limits atbrīvojas) un 193 (pārlūka tiesības, tieša dzēšana atteikta).
- `scripts/attack/cases-forum.ts`: 3 mēģinājumi dzēst svešas grupas birku. `npm run db:attack` 423 no 423.
- Pilns `npm run test:e2e` 56 no 56.

### Attēli
- 153. attēls. Birku pārvaldība zem plūsmas telefonā, 390 px (`atteli/153-birkas-parvaldiba-390.png`).
- 154. attēls. Birku pārvaldība labajā joslā datorā ar 3 birkām, 1440 px (`atteli/154-birkas-parvaldiba-1440.png`).
- 155. attēls. Birkas dzēšanas apstiprinājums telefonā, 390 px (`atteli/155-birkas-dzesana-390.png`).
- 156. attēls. Birkas dzēšanas apstiprinājums datorā, 1440 px (`atteli/156-birkas-dzesana-1440.png`).
- 157. attēls. Birku pārvaldība gaišajā režīmā telefonā, 390 px (`atteli/157-birkas-parvaldiba-gaiss-390.png`).
- 158. attēls. Birku pārvaldība gaišajā režīmā datorā, 1440 px (`atteli/158-birkas-parvaldiba-gaiss-1440.png`).

Attēlus uzņem `e2e/birku-parvaldiba.spec.ts` ar testa grupu, kuru tīrīšana pēc testa izdzēš.

## 28. Lomas un grupas iestatījumi

### Ko tas dod lietotājam
Grupas kapteinis (klasē skolotājs) tagad pārvalda savu grupu vienā lapā "Grupas iestatījumi". Saite "iestatījumi" ir kanālu saraksta beigās, telefonā kanālu logā. To redz tikai grupas administratori un globālie administratori. Parasts biedrs un viesis, kas atver adresi tieši, redz teikumu "Iestatījumus maina grupas kapteiņi.".

Lapā ir četras sadaļas. "Par grupu" maina nosaukumu, aprakstu, krāsu un to, kas var ienākt (jebkurš vai ar pieteikumu). Klasei un galvenajai grupai redzamība ir slēgta, un lapa pasaka iemeslu. "Biedri un kapteiņi" rāda pieteikumus ar pogām "Apstiprināt" un "Noraidīt", visus biedrus, pogas "Iecelt par kapteini" un "Noņemt kapteiņa lomu" (līdz 5 kapteiņiem) un "Izņemt" ar apstiprinājuma logu. Kapteini izņemt nevar, vispirms jānoņem loma. "Ielūguma kods" rāda kodu ar pogu "Kopēt" un "Nomainīt kodu", lai izņemts biedrs ar veco kodu vairs netiktu iekšā. "Grupas birkas forumā" ļauj birku pārdēvēt un dzēst.

Galvenajā forumā pie izvēlētās grupas birkas filtrā ir poga "Ziņot". Ziņojums nonāk `/admin` sarakstā kā "Grupas birka" ar saiti uz grupas iestatījumiem.

Visas lomu tiesības ir apkopotas tabulā `docs/dokumentacijai/lomas.md`. Katrai rindai ir datubāzes tests vai e2e tests, kas to pierāda.

### Kā tas uzbūvēts
- Migrācija v30 (`supabase/migrations/20261213080000_v30_club_admin_core.sql` un `..._080100_v30_club_admin_rls.sql`), uzlikta Supabase.
- `rpc_remove_club_member(p_club, p_user)`: izņem biedru. Drīkst grupas vai globālais administrators. Atsaka galvenajai grupai, sev, administratoram un ne-biedram. Grupas rinda tiek bloķēta pirms pārbaudēm.
- Politika `leave_club`: tiešs `delete` no `club_members` der tikai savai rindai. Agrāk grupas administrators varēja tieši izdzēst arī otra administratora rindu. To atrada uzbrukumu skripts (2 kļūmes pirms v30).
- `rpc_rename_club_tag(p_tag, p_name)`: pārdēvē grupas birku ar tiem pašiem noteikumiem kā izveidošana. Jauns unikāls indekss `club_tags_club_name_key` neļauj vienā grupā divas birkas ar vienu nosaukumu.
- `rpc_rotate_club_invite(p_club)`: jauns 12 zīmju ielūguma kods, vecais pārstāj derēt.
- `reports.target_type` papildināts ar `club_tag`. Ziņot var tikai par birku, kuru ziņotājs redz.
- CHECK `clubs_main_public`: galvenā grupa vienmēr ir publiska.
- Migrācija v30b (`20261213080200_v30b_captain_guard_core.sql` un `..._080300_v30b_captain_guard_rls.sql`): citam kapteinim lomu noņem tikai grupas dibinātājs vai globālais administrators. Drošības audits atrada, ka kapteinis varēja divos soļos pārņemt grupu: noņemt lomu dibinātājam un tad viņu izņemt. Pārbaude ir gan `rpc_set_club_admin`, gan trigerī `guard_member_change`, lai to neapiet ar tiešu `update`. Izņemot biedru no privātas grupas, ielūguma kods mainās automātiski.
- Servera darbības `lib/actions/club-settings.ts` (`updateClub`, `removeMember`, `rotateInvite`, `renameClubTag`), dati `lib/data/club-settings.ts`, lapa `app/(app)/g/[slug]/iestatijumi/page.tsx`, komponentes `components/club/settings/` (`ClubDetailsForm`, `MemberManager`, `InviteAndTags`). `ClubView.canManage` (`lib/data/clubs.ts`) nosaka, vai rādīt saiti.
- Iepriekš esošās funkcijas `rpc_handle_join_request` un `rpc_set_club_admin` lietotnē nebija izmantotas. Tagad tām ir pogas.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 30: lomu tabula un administratoru gājiens. Klienta kartītes TL-E0EBB431 prasība "Vairāki administratori" (līdz 5 grupā). 9. cikla piezīme par birkas pārdēvēšanu un "Ziņot". Nemaināmais noteikums "katram ierakstam ir Ziņot".

### Kā tas pārbaudīts
- `e2e/grupas-iestatijumi.spec.ts` (6 testi): viesis un biedrs iestatījumus neredz; kapteinis maina aprakstu, apstiprina pieteikumu, ieceļ un noņem kapteini, izņem biedru, maina ielūguma kodu un pārdēvē birku; kapteinis atver iestatījumus telefonā no kanālu loga; globālais administrators maina svešu grupu, galvenajai grupai redzamība slēgta; biedrs ziņo par grupas birku.
- `supabase/test.sql` 194 līdz 205: izņemšana, tieša dzēšana, pārdēvēšana, ziņojums par birku, `clubs` labošana, ielūguma koda maiņa, dibinātāja aizsardzība (202, 203), automātiska koda maiņa (204), `search_path` (205). `npm run db:test` 205 testi bez kļūdām.
- `scripts/attack/cases-club-admin.ts`: 19 uzbrukumi, arī "noņem lomu dibinātājam, tad izņem". `npm run db:attack` 442 no 442.

### Attēli
- 159. attēls. Grupas iestatījumi kapteinim datorā, 1440 px (`atteli/159-iestatijumi-1440.png`).
- 160. attēls. Grupas iestatījumi kapteinim telefonā, 390 px (`atteli/160-iestatijumi-390.png`).
- 161. attēls. Biedra izņemšanas apstiprinājums datorā, 1440 px (`atteli/161-iznemt-1440.png`).
- 162. attēls. Galvenās grupas iestatījumi globālajam administratoram telefonā, 390 px (`atteli/162-iestatijumi-galvena-390.png`).

Attēlus uzņem `e2e/grupas-iestatijumi.spec.ts` ar testa grupu, kuru tīrīšana pēc testa izdzēš.

## 29. Vaibo Compilo: koda palaišana pārlūkā

### Ko tas dod lietotājam
Kreisajā grupu joslā ir jauna poga ar koda zīmi, kas atver lapu "Vaibo Compilo" (`/compilo`). Telefonā tā ir grupu logā rindā "Vaibo Compilo". Lapā var uzrakstīt un palaist kodu bez konta, arī viesis. Uzbūve ir kā tiešsaistes kompilatoram: pa kreisi valodu saraksts, vidū redaktors ar rindu numuriem, pa labi izvade un lauks "Ievade". Telefonā tās ir viena zem otras.

Valodas ir HTML ar CSS un JS, JavaScript, Python un PHP. Katrai ir sākuma piemērs, kas lasa vārdu no lauka "Ievade" un kaut ko izrēķina. Poga "Palaist" vai Cmd/Ctrl+Enter palaiž kodu, "Apturēt" to aptur, "Notīrīt" iztīra izvadi, "Atjaunot piemēru" ieliek sākuma piemēru atpakaļ. HTML valodā priekšskatījums mainās pats, kamēr raksti, un `console.log` parādās zem tā. Kļūdas rāda rindas numuru: JavaScript "Kļūda 2. rindā: ReferenceError", Python ar `File "main.py", line 3`, PHP ar `index.php on line 3`. Programma, kas darbojas ilgāk par 10 sekundēm, tiek apturēta ar paziņojumu. C un C++ ir sarakstā ar zīmi "drīz".

Ienācis lietotājs var spiest "Saglabāt" (koda gabals ar nosaukumu, līdz 200) un "Dalīties", kas nokopē saiti `/compilo?k=...`. Saiti var atvērt arī viesis. Kopīgotam svešam kodam ir poga "Ziņot". Čatā katram koda blokam valodā, ko Compilo palaiž, ir poga "Palaist", kas atver šo kodu Compilo. Svešs HTML kods no saites vai čata pats netiek palaists: priekšskatījums sākas tikai pēc "Palaist" vai pēc labošanas.

### Kā tas uzbūvēts
- Smilškaste: lapa `/compilo-runner` (`app/compilo-runner/route.ts`, saturs `lib/compilo/runner-html.ts`) ir paslēpts iframe ar `sandbox="allow-scripts"` bez `allow-same-origin`. Tai ir tukša izcelsme, tāpēc kods netiek pie Vaibo sīkdatnēm, localStorage un lapas DOM. CSP galvene: `default-src 'none'`, `sandbox allow-scripts`, tīkls (`connect-src`) un skripti atļauti tikai no `/compilo-vendor/`. Lapa ir izslēgta no kopējām drošības galvenēm (`next.config.ts`).
- Kods izpildās Web Worker iekšā smilškastē. "Apturēt" un 10 sekunžu limits izsauc `worker.terminate()`, tāpēc arī `while (true) {}` tiek apturēts, un lapa nesasalst. Laiks sāk skaitīties tikai pēc valodas ielādes.
- Python: Pyodide 314.0.8 (MPL-2.0, ap 13 MB). PHP: `php-wasm` 0.2.0, PHP 8.4 (Apache-2.0, ap 12 MB). Abus `scripts/compilo-vendor.ts` nokopē uz `public/compilo-vendor/` pirms `npm run dev` un `npm run build`. Mape nav gitā. Faili ielādējas tikai tad, kad valodu palaiž pirmo reizi, un paliek pārlūka kešā.
- HTML priekšskatījums ir otrs iframe ar `sandbox="allow-scripts"`. Dokumenta pirmajā rindā ir CSP `default-src 'none'` (`lib/compilo/languages.ts`, `previewDocument`), tāpēc lietotāja HTML nevar sūtīt pieprasījumus.
- Saziņa ar smilškasti notiek ar `postMessage`. Lapa pieņem ziņas tikai no sava iframe loga (`components/compilo/useRunner.ts`), smilškaste tikai no vecāka loga. Izvadi krāj un ieliek lapā reizi 50 ms, līdz 200 000 zīmēm.
- Koda gabali: migrācija v31 (`supabase/migrations/20261213090000_v31_compilo_snippets_core.sql` un `..._090100_v31_compilo_snippets_rls.sql`), tabula `compilo_snippets` (valoda, nosaukums līdz 80 zīmēm, kods līdz 100 000, ievade līdz 10 000, `is_shared`, `is_demo`). Trigeris atļauj 200 gabalus lietotājam un neļauj mainīt autoru. RLS: autors redz un maina savus, kopīgotos redz jebkurš, arī viesis, globālais administrators redz visus. `reports.target_type` papildināts ar `compilo_snippet`.
- Servera darbības `lib/actions/compilo.ts` (`saveSnippet`, `setSnippetShared`, `deleteSnippet`), dati `lib/data/compilo.ts`, lapa `app/(app)/compilo/page.tsx`, komponentes `components/compilo/` (`Compilo`, `CodeEditor`, `LanguageList`, `OutputPanel`). Čata poga: `components/code/CodeBlock.tsx` nodod kodu caur `sessionStorage` (`lib/compilo/handoff.ts`).
- Demo: 3 kopīgoti koda gabali (Python, JavaScript, PHP) no demo lietotājiem, `scripts/demo/seed-compilo.ts`.

### Kuru prasību tas izpilda
`docs/BACKLOG.md` punkts 31 (Adriana lēmums 08.12. 09:20): Vaibo Compilo ar pogu grupu joslā, viesis palaiž kodu bez konta, uzbūve kā programiz.com, valodas HTML, JavaScript, Python un PHP, kļūdas ar rindas numuru, "Notīrīt", "Apturēt", 10 sekunžu limits, "Saglabāt", "Dalīties", poga "Palaist" čatā. NAKTS_CIKLS.md noteikums "Lietotāju kods darbojas tikai smilškastē". Maskots `kapuce` tukšajā izvadē (BACKLOG punkts 33). C un C++ vēl nav, tie nāk nākamajā ciklā.

### Kā tas pārbaudīts
- `e2e/compilo.spec.ts` (5 testi): viesis palaiž piemēru Python, JavaScript, PHP un HTML valodā un redz izvadi; kļūda rāda rindas numuru JavaScript un Python; `while (true) {}` aptur poga un 10 sekunžu limits, pēc tam smilškaste strādā tālāk; kods nevar nolasīt sīkdatni `compilo_secret`, vecāka lapu un sūtīt pieprasījumus ne JavaScript, ne HTML priekšskatījumā; C++ ir "drīz".
- `e2e/compilo-saglabat.spec.ts`: Python koda bloks čatā, poga "Palaist", izvade Compilo, "Saglabāt", viesis neredz nekopīgotu kodu, "Dalīties", viesis atver saiti un palaiž kodu.
- `lib/compilo/compilo.test.ts` (5 vienībtesti): valodu nosaukumi no koda bloka, piemēri, nodošanas pārbaude, priekšskatījuma CSP, smilškastes CSP.
- `supabase/test.sql` 206 līdz 214 un `scripts/attack/cases-compilo.ts` (14 uzbrukumi): sveši nekopīgoti gabali nav lasāmi, viesis lasa tikai kopīgotos, 201. gabals neizdodas, autoru mainīt nevar.

### Attēli
- 163. un 164. attēls. Compilo pirmā atvēršana telefonā un datorā (`atteli/163-compilo-sakums-390.png`, `atteli/164-compilo-sakums-1440.png`).
- 165. un 166. attēls. Python piemērs pēc palaišanas (`atteli/165-compilo-python-390.png`, `atteli/166-compilo-python-1440.png`).
- 167. un 168. attēls. HTML ar dzīvu priekšskatījumu (`atteli/167-compilo-html-390.png`, `atteli/168-compilo-html-1440.png`).
- 169. un 170. attēls. JavaScript kļūda ar rindas numuru (`atteli/169-compilo-kluda-390.png`, `atteli/170-compilo-kluda-1440.png`).
- 171. un 172. attēls. PHP piemērs gaišajā režīmā (`atteli/171-compilo-php-gaiss-390.png`, `atteli/172-compilo-php-gaiss-1440.png`).

Attēlus uzņem `scripts/docs/compilo-screens.ts` kā viesis.

## 30. Kļūdu un drošības cikls: aizliegums ienākt grupā atkal

**Ko tas dara lietotājam.** Grupas kapteinis, izņemot biedru, var atzīmēt "Neļaut ienākt atkal". Izņemtais tad vairs netiek grupā ne ar pogu "Iekšā", ne ar ielūguma kodu, ne ar pieteikumu. Iestatījumu lapā ir saraksts "Aizliegts ienākt" ar pogu "Atļaut ienākt", ar ko aizliegumu var noņemt. Privātās grupas ielūguma kods pēc izņemšanas nomainās pats. Ielūguma kodu tagad redz tikai kapteinis un globālais administrators, parasts biedrs to vairs neredz. Administrators var noņemt ziņotu grupas birku un ziņotu Compilo koda gabalu tieši no lapas `/admin`.

**Kā tas uzbūvēts.** Migrācija v32 (`20261213100000_v32_club_bans_core.sql` un `20261213100100_v32_club_bans_rls.sql`) izveido tabulu `club_bans` (grupa, lietotājs, kas aizliedza, laiks). Pārlūks tajā neraksta. Ierakstu veido `rpc_remove_club_member` ar parametru `p_ban`, noņem `rpc_club_unban`, sarakstu dod `rpc_club_bans`. Trigeris uz `club_members` un `club_join_requests` aptur jebkuru ceļu atpakaļ grupā. Grupas dibinātājam un globālajam administratoram ienākt aizliegt nevar. `moderate_report` darbība "remove" tagad strādā arī veidiem `club_tag` un `compilo_snippet`. Saskarnē izmaiņas ir `components/club/settings/MemberManager.tsx`, darbības `removeMember` un `unbanMember` failā `lib/actions/club-settings.ts`.

**Kuru prasību tas izpilda.** Klienta kartītes prasība par biedru relācijām un vairākiem administratoriem. 30. punktā (12. cikls) bija pieņemts lēmums, ka izņemts biedrs publiskā grupā var ienākt atkal, un aizliegums atlikts uz kļūdu ciklu. Lietotāji ir nepilngadīgi, tāpēc kapteinim vajag veidu, kā traucētāju noturēt ārpus grupas.

**Kādi testi to pārbauda.** `supabase/test.sql` testi 215 līdz 220: aizliegums aptur pievienošanos, kodu, pieteikumu un tiešu ierakstu, dibinātāju aizliegt nevar, kodu biedrs neredz. `scripts/attack/cases-club-bans.ts` mēģina to pašu kā uzbrucējs caur REST (`npm run db:attack` 477 no 477). `e2e/grupas-iestatijumi.spec.ts` izņem biedru ar aizliegumu, pārbauda, ka viņš ar jauno kodu neienāk, un tad atļauj ienākt. `e2e/compilo-smilskaste.spec.ts` pārbauda, ka Compilo kods netiek pie krātuves, WebSocket, Vaibo lapas un tīkla.

**Attēli.**
- 173. attēls. Grupas iestatījumi ar sarakstu "Aizliegts ienākt" (`atteli/173-grupas-aizliegti-1440.png`).

## 31. Ātrums: mazāk gaidīšanas starp lapām (daļēji)

**Ko tas dara lietotājam.** Lapas atveras ātrāk. Grupas čats agrāk serverī tika gatavots 1,15 sekundes, tagad 0,38 sekundes. Galvenais forums agrāk 1,13 sekundes, tagad 0,45 sekundes. Uzreiz pēc klikšķa uz saites lapas augšā parādās plāna josla grupas krāsā, tāpēc ir redzams, ka lapa ielādējas. Grupas josla, kanālu saraksts un virsraksts parādās pirmie, un kanāla saturs nāk tūlīt pēc tiem ar Vaibiņu un tekstu "Ielādē". Čatā pēdējo ziņu attēli ielādējas uzreiz, nevis tikai pēc ritināšanas. Ziņa, kas atnāk, kamēr čats vēl ielādējas, vairs nepazūd.

**Kā tas uzbūvēts.** Lielākā daļa laika gāja, gaidot Supabase atbildes vienai pēc otras. Katra atbilde no Frankfurtes nāk 100 līdz 200 ms. Tāpēc izmaiņas samazina gaidīšanas kārtas.
- Sesijas pārbaude. `lib/data/me.ts` un `proxy.ts` lieto `auth.getClaims()`, kas pārbauda JWT parakstu ar projekta publisko ES256 atslēgu pašā serverī. Agrāk katrā lapā bija 2 pieprasījumi uz `/auth/v1/user`. Ceļiem, kas raksta ar servisa atslēgu (`app/api/avatar/route.ts`, `lib/actions/files.ts`), un Classroom panelim lietotāju joprojām pārbauda Auth serveris ar `getAuthUser()`.
- Paralēli vaicājumi. `getClub` (`lib/data/clubs.ts`) agrāk lasīja 5 lietas pēc kārtas, tagad tikai 2 kārtās. Kanālus un biedrus grupas izkārtojums sāk lasīt uzreiz pēc grupas id (`getClubBase`). Dienas uzdevums un tā izpilde nāk vienā vaicājumā. Visu čata failu parakstītās saites dod viens `createSignedUrls` pieprasījums, agrāk tas bija viens pieprasījums katram failam. Sākumlapa ienākušajam lietotājam galamērķi "Uz grupām" rēķina paralēli pārējiem datiem.
- Kešs. Uzlīmju katalogs un galvenās grupas adrese ir vienādi visiem lietotājiem. Tos lasa klients bez sesijas (`lib/supabase/public.ts`) un glabā `unstable_cache` kešā 5 minūtes un 1 stundu.
- Pārlūka JavaScript. `zod` vairs nenonāk pārlūkā: joslas kārtības pārbaude ir pārcelta uz `lib/rail/schema.ts`. Supabase pārlūka bibliotēka ielādējas tikai pēc lapas (`lib/supabase/client.ts`, `loadBrowserClient`), klātbūtnei tikai tad, kad pārlūks ir brīvs. Sākumlapas JS samazinājās no 341 KB uz 242 KB, pārējās lapās par 25 līdz 30 KB.
- Ielādes stāvoklis. `components/shell/NavProgress.tsx` rāda joslu pēc klikšķa uz `Link`. Kanāla saturs ir aiz `Suspense` lapā `app/(app)/g/[slug]/[kanals]/page.tsx`. `loading.tsx` te netiek lietots, jo tad neesoša tēma atgrieztu statusu 200, nevis 404.
- Čats. Pēdējās 6 ziņas ielādē attēlus ar `loading="eager"` un `fetchPriority="high"`. Saknes izkārtojumā ir `preconnect` uz Supabase. Pēc Realtime abonēšanas čats ielasa ziņas, kas atnāca kopš servera renderēšanas (`catchUp`).
- Indeksi. Migrācija v33 (`20261213140000_v33_perf_indexes_core.sql`) pievieno 5 indeksus ārējām atslēgām, pēc kurām lietotne filtrē: `club_members (user_id, joined_at)`, `comments (post_id, created_at)`, `events (club_id, starts_at)`, `xp_events (user_id)`, `registrations (user_id, created_at)`. `explain analyze` rāda, ka ar pašreizējiem 184 biedru ierakstiem secīga lasīšana aizņem 0,1 ms. Indeksi ir nākotnei, kad datu būs vairāk. Datubāze nebija lēnā vieta: `pg_stat_statements` lēnākais lasīšanas vaicājums aizņem zem 15 ms.
- Mērīšana. `npm run perf` mēra katru galveno lapu produkcijas būvē: servera atbildi, HTML, FCP, LCP un JS apjomu. `scripts/lighthouse.sh` palaiž Lighthouse 390 un 1440 px platumā 3 reizes katrai lapai un ņem mediānu. Ar `VAIBO_PERF_LOG=1` serveris žurnālā raksta katru Supabase pieprasījumu un tā ilgumu, bez galvenēm un atslēgām.

**Mērījumi** (produkcijas būve, `npm run perf`, dators bez tīkla ierobežojuma, ienācis demo kapteinis).

| Lapa | TTFB bija, ms | TTFB tagad, ms | LCP bija, ms | LCP tagad, ms | JS bija, KB | JS tagad, KB | Supabase pieprasījumi bija | tagad |
|---|---|---|---|---|---|---|---|---|
| `/` | 1116 | 317 | 1564 | 332 | 341 | 242 | 10 | 7 |
| `/atklat` | 712 | 173 | 1052 | 480 | 431 | 401 | | 6 |
| `/g/vaibo/forums` | 1129 | 448 | 1040 | 860 | 425 | 396 | 20 | 17 |
| `/g/vtdt-web/cats` | 1151 | 377 | 1456 | 1044 | 451 | 422 | 25 | 20 |
| `/g/vtdt-web/pasakumi` | 929 | 406 | 908 | 400 | 425 | 396 | | 12 |
| `/g/vtdt-web/projekti` | 900 | 373 | 1068 | 672 | 425 | 396 | | |
| `/balvas` | 490 | 170 | 876 | 500 | 431 | 402 | | 8 |
| `/vaibo-plus` | 882 | 411 | 1084 | 412 | 447 | 418 | 10 | 5 |
| `/compilo` | 755 | 240 | 780 | 316 | 438 | 409 | 8 | 4 |
| `/draugi` | 533 | 204 | 632 | 236 | 431 | 401 | | |
| `/mani-pasakumi` | 406 | 119 | 412 | 224 | 430 | 401 | | |
| `/u/css_cirka` | 845 | 570 | 996 | 520 | 438 | 409 | 16 | 12 |

Lighthouse Performance tagad (mediāna no 3). Pirms izmaiņām tika izmērītas 2 lapas: čats 56 telefonā un 97 datorā, sākumlapa 94 un 100.

| Lapa | 390 px | 1440 px |
|---|---|---|
| `/` | 95 | 100 |
| `/atklat` | 90 | 99 |
| `/g/vaibo/forums` | 86 | 97 |
| `/g/vtdt-web/cats` | 79 | 98 |
| `/g/vtdt-web/pasakumi` | 86 | 99 |
| `/balvas` | 83 | 99 |
| `/vaibo-plus` | 87 | 99 |
| `/compilo` | 90 | 100 |

**Kas vēl nav izdarīts.** Telefonā čats (79) un balvas (83) vēl nesasniedz 85. Čatā lielāko saturu veido demo attēls no Supabase krātuves oriģinālajā izmērā. Balvās teksts parādās pēc ielādes stāvokļa ar Vaibiņu. Čata LCP datorā ir 1044 ms, tas ir nedaudz virs 1 sekundes.

**Kuru prasību tas izpilda.** Adriana piezīme 13.12.: lietotne liekas lēna (BACKLOG punkts 34).

**Kādi testi to pārbauda.** `e2e/atrums.spec.ts` pārbauda 3 lietas: josla parādās pēc klikšķa un pazūd, kad lapa atvērta; klikšķis uz tās pašas lapas saites joslu neieslēdz; profila kartītes saite joslu neieslēdz. `supabase/test.sql` 221. tests pārbauda, ka ir visi 5 indeksi. `lib/rail/layout.test.ts` pārbauda joslas kārtību no jaunā `schema.ts`. Pilns `npm run test:e2e` pārbauda, ka viss pārējais strādā ar jauno sesijas pārbaudi.

**Attēli.**
- 174. attēls. Pāreja uz čatu: josla grupas krāsā lapas augšā, iepriekšējā lapa vēl redzama (`atteli/174-pareja-1440.png`).
- 175. attēls. Čats pēc ielādes, pēdējo ziņu attēli ir redzami uzreiz (`atteli/175-cats-ieladets-1440.png`).
- 176. attēls. Forums telefonā. Saite apakšējā joslā ir iepriekšielādēta, tāpēc pāreja ir tūlītēja (`atteli/176-forums-ieladets-390.png`).

## 32. Ātrums telefonā: čats un balvas

**Ko tas dara lietotājam.** Telefonā čats atveras uzreiz pie jaunākajām ziņām. Agrāk pirms JavaScript ielādes bija redzamas vecākās ziņas, un pēc mirkļa saraksts nolēca uz leju. Pirmā ekrāna attēls ielādējas kopā ar lapu. GIF sākumā rāda nekustīgu kadru (apmēram 30 KB) un sāk kustēties, kad lapa ir ielādēta, tāpēc lielais kustīgais fails (līdz 1 MB) netraucē pārējai lapai. Balvu lapa vairs nerāda Vaibiņu ar "Ielādē", jo tā serverī ir gatava 0,2 līdz 0,4 sekundēs un uzreiz parāda virsrakstu.

**Kā tas uzbūvēts.**
- Čata dati 2 kārtās. `getChatData` (`lib/data/chat.ts`) ziņu vaicājumā iegulst autoru, GIF (`giphy_gifs!gif_id`) un faila rindu (`attachments!attachment_id`). Reakcijas, emoji reakcijas, pārsūtīto ziņu oriģināli un failu parakstītās saites nāk otrajā kārtā kopā. Agrāk bija 4 kārtas pēc kārtas. RLS darbojas arī iegultajām rindām: fails, ko lietotājs nedrīkst redzēt, atnāk kā tukšums.
- Čats bez `Suspense`. Lapā `app/(app)/g/[slug]/[kanals]/page.tsx` čata saturs ir pirmajā HTML daļā. Pārējie kanāli joprojām straumējas aiz `Suspense`.
- Attēla iepriekšielāde. `ChatChannel` ar React `preload()` ieliek lapas galvā `<link rel="preload" as="image">` pēdējo 6 ziņu attēliem, ar `fetchPriority="high"` un `referrerPolicy="no-referrer"`.
- Saraksts sākas apakšā. Čata ritināmais bloks ir `flex-col-reverse` (`components/chat/ChatView.tsx`). Pārlūks to atver apakšā bez JavaScript. Šādā blokā `scrollTop` apakšā ir 0, tāpēc pārbaude "lietotājs ir pie apakšas" ir `Math.abs(scrollTop) < 120`.
- Ielāde pēc lapas. Jaunā funkcija `afterLoad` (`lib/after-load.ts`) izsauc darbību pēc notikuma `load`, kad pārlūks ir brīvs. To lieto Supabase pārlūka klients (`useBrowserClient`), klātbūtne (`OnlinePresence`), koda iekrāsošana (`CodeBlock`) un kustīgais GIF (`GifImage`).
- Balvas. Izdzēsts `app/(app)/balvas/loading.tsx`.
- Mērīšana. `PERF_LCP_TRACE=1 npm run perf` telefona skatā ar 4 reizes lēnāku procesoru izdrukā katru lielākā elementa (LCP) kandidātu ar laiku un elementa klasi.

**Mērījumi** (produkcijas būve, ienācis demo kapteinis).

| Lapa | TTFB bija, ms | TTFB tagad, ms | Lighthouse 390 px bija | tagad | Lighthouse 1440 px bija | tagad |
|---|---|---|---|---|---|---|
| `/g/vtdt-web/cats` | 377 | 525 | 79 | 81 | 98 | 98 |
| `/balvas` | 170 | 428 | 83 | 89 | 99 | 100 |

Čata TTFB tagad ir lielāks nekā ar `Suspense`, jo serveris sūta lapu tikai tad, kad ziņas ir gatavas. Toties saturs ir redzams agrāk: telefona skatā ar lēnāku procesoru pirmais attēls parādās pēc 1,18 sekundēm.

Lighthouse Performance visām lapām tagad (mediāna no 3): `/` 92 un 100, `/atklat` 96 un 99, forums 85 un 97, čats 81 un 98, pasākumi 86 un 99, balvas 89 un 100, Vaibo+ 87 un 99, Compilo 90 un 100.

**Kas vēl nav izdarīts.** Čats telefonā Lighthouse simulācijā ir 81, nevis vismaz 85. Lighthouse lēnā 4G simulācija pieskaita lielākajam elementam visus skriptus, kas sākuši lādēties pirms tā (apmēram 360 līdz 460 KB). Pārbaudīts un neizdevās: attēls no tās pašas adreses (pārsūtīšana caur Next) rezultātu nemainīja.

**Kuru prasību tas izpilda.** Adriana piezīme 13.12.: lietotne liekas lēna (BACKLOG punkts 34).

**Kādi testi to pārbauda.** Pilns `npm run test:e2e` pārbauda čatu (ziņas, GIF, faili, piespraustās, ritināšana līdz ziņai), jo ritināmais bloks un datu ielāde mainījās. `npm run test:unit` 163 testi.

**Attēli.**
- 177. attēls. Čats telefonā ar izslēgtu JavaScript: servera HTML jau rāda jaunākās ziņas un attēlu (`atteli/177-cats-bez-js-390.png`).
- 178. attēls. Tas pats čats datorā ar izslēgtu JavaScript (`atteli/178-cats-bez-js-1440.png`).
- 179. attēls. Balvu lapa telefonā bez ielādes stāvokļa (`atteli/179-balvas-390.png`).
- 180. attēls. Balvu lapa datorā (`atteli/180-balvas-1440.png`).

## 33. Kļūdu un drošības cikls: aizliegums pieteicējam, saprotami kļūdu teksti un balvu poga

**Ko tas dara lietotājam.** Grupas kapteinis pieteikumu sarakstā tagad var spiest "Aizliegt ienākt". Lietotne vispirms jautā apstiprinājumu, jo pieteikums pazūd un cilvēks vairs netiek grupā ne ar pieteikumu, ne ar ielūguma kodu. Aizliegto var atkal ielaist sarakstā "Aizliegts ienākt" ar pogu "Atļaut ienākt". Kļūdu teksti, ko rāda datubāze, tagad lieto tos pašus vārdus kā saskarne: "aizliegt ienākt" un "atļaut ienākt", nevis "bloķēt". Klases grupā tie saka "skolotājs", nevis "kapteinis". Cilvēks, kuram ienākt aizliegts, redz tekstu "Šajā grupā tev ir aizliegts ienākt." Balvu lapā poga "Paņemt balvu" vairs nesaplūst ar krāsaino kartīti: tā ir balta ar tumšu tekstu. Nepieejamā balva ("Vēl 300 XP", "Tikai Vaibo+") ir tumša poga ar slēdzenes ikonu abos režīmos.

**Kā tas uzbūvēts.** Migrācija v34 (`20261213160000_v34_club_ban_texts_core.sql` un `20261213160100_v34_club_ban_texts_rls.sql`) pārraksta v32 funkciju kļūdu tekstus. Palīgfunkcija `vaibo_club_leader_word` dod vārdu "kapteinis" vai "skolotājs" pēc grupas veida, bet tikai biedram vai globālajam administratoram, lai svešinieks no teksta neuzzina, ka grupa ir klase. Tiesības tagad pārbauda pirms jautājuma, vai grupa eksistē, tāpēc ne-kapteinis neesošu un svešu grupu neatšķir. Jaunā funkcija `rpc_club_ban(p_club, p_user)` aizliedz ienākt cilvēkam, kas nav biedrs: izdzēš viņa pieteikumu un ieraksta `club_bans`. Sevi, dibinātāju, globālo administratoru un citu kapteini aizliegt nevar. Vienam kapteinim ir ne vairāk kā 30 aizliegumu minūtē (žurnāls `menu_action_log`, veids `club_ban`). Saskarnē jaunā darbība ir `banApplicant` failā `lib/actions/club-settings.ts` un apstiprinājuma logs `components/club/settings/MemberManager.tsx`. Balvu pogai ir jauns `Button` variants `onColor` (`components/ui/Button.tsx`), ko lieto `components/prizes/RedeemButton.tsx`.

**Kuru prasību tas izpilda.** BACKLOG sadaļa K (kļūdu un drošības cikls) un iepriekšējā cikla piezīmes: 12. cikla drošības audita vidējais punkts (aizliegt varēja tikai pašreizēju biedru), zemais punkts ("Grupa nav atrasta" pirms tiesību pārbaudes), `tekstu-redaktors` piezīme par 9 tekstiem ar "bloķēt" un `dizaina-qa` piezīme par balvu pogu (nakts 4 cikls 2). Klienta kartītes prasība par biedru relācijām un vairākiem administratoriem. Lietotāji ir nepilngadīgi, tāpēc kapteinim vajag noturēt traucētāju arī tad, ja tas vēl nav ticis grupā.

**Kādi testi to pārbauda.** `supabase/test.sql` testi 222 līdz 228: teksti grupā un klasē, aizliegts svešinieks klasē nedabū vārdu "skolotājs", ne-kapteinis neesošai grupai saņem tiesību kļūdu, aizliegums pieteicējam izdzēš pieteikumu un aptur jaunu, atteikumi sev, dibinātājam un globālajam administratoram, limits 30 minūtē, `rpc_club_ban` tiesības. `scripts/attack/cases-club-bans.ts` 5 jauni uzbrukumi (`npm run db:attack` 480 no 480). `e2e/grupas-iestatijumi.spec.ts` tests "kapteinis aizliedz ienākt pieteicējam" spiež pogu, apstiprina un pārbauda, ka datubāze jaunu pieteikumu neņem. `e2e/lomas.spec.ts` lomu gājiens tagad iet arī uz `/compilo` 390 un 1440 px: viesis redz "Palaist", bet ne "Saglabāt". `e2e/compilo-saglabat.spec.ts` jauns tests: koda gabala nosaukums ar HTML un emoji kopīgotā saitē ir teksts, skripts neizpildās, nosaukums virs 80 zīmēm tiek atraidīts.

**Attēli.**
- 181. attēls. Balvu plaukts telefonā, tumšais režīms (`atteli/181-balvas-poga-390.png`).
- 182. attēls. Balvu plaukts datorā, tumšais režīms: baltās pogas "Paņemt balvu" un tumšās "Vēl ... XP" (`atteli/182-balvas-poga-1440.png`).
- 183. attēls. Balvu plaukts telefonā, gaišais režīms (`atteli/183-balvas-poga-gaiss-390.png`).
- 184. attēls. Balvu plaukts datorā, gaišais režīms (`atteli/184-balvas-poga-gaiss-1440.png`).
- 185. attēls. Apstiprinājums "Aizliegt ... ienākt?" grupas iestatījumos (`atteli/185-aizliegt-pieteicejam-1440.png`).

## 34. Ātrums: logi pēc vajadzības, čats savā lapā un ātrākas failu saites

**Ko tas dara lietotājam.** Grupas kanāli ielādē mazāk JavaScript, tāpēc telefonā lapa ir gatava agrāk. Logi, kurus atver tikai ar klikšķi (emoji, GIF, komandu palīgs, pārsūtīšana, piespraustās ziņas, ziņošana, failu skatītājs, Cmd+K meklēšana un profila kartīte), ielādējas fonā pēc lapas ielādes. Tāpēc tie atveras tāpat kā agrāk. Ja kāda loga failu ielādēt neizdodas (piemēram, cilne bija atvērta pāri jaunai versijai), logs saka "Pārlādē lapu un pamēģini vēlreiz", un čats paliek vietā. GIF čatā sākumā ir pelēks laukums tajā pašā izmērā, pēc lapas ielādes nekustīgs kadrs, un pusotru sekundi vēlāk tas sāk kustēties, ja ir ekrānā. Čatā ar failiem atkārtota atvēršana ir ātrāka, jo failu saites serveris atceras 5 minūtes.

**Kā tas uzbūvēts.**
- Logi pēc vajadzības: `components/lazy/sheets.tsx`. Katrs logs ir `next/dynamic` ar `ssr: false`. Apvalks `onFirstOpen` neko nerāda, kamēr logs nav atvērts pirmo reizi, pēc tam logs paliek lapā, lai aizvēršanas kustība strādā. `usePreloadSheets` ar `afterLoad` ielādē visus logus fonā. Ielādes kļūda dod logu "Neizdevās atvērt", nevis kļūdas ekrānu `app/(app)/error.tsx`.
- Meklēšana: `components/search/LazySearchPalette.tsx` klausās Cmd+K un pogu "Meklēt" un pirmajā reizē ielādē `SearchPalette` jau atvērtu (`initialOpen`). Notikuma nosaukums ir `lib/search-event.ts`.
- Profila kartīte: `ProfileCardProvider` saturu (`ProfileViews`) ielādē ar `next/dynamic`.
- `emojiName` pārcelts uz `lib/emoji/name.ts`, lai `:nosaukums` pabeigšana neielādē visu emoji izvēlni.
- Čats savā mapē: `app/(app)/g/[slug]/cats/page.tsx`. Next katrai lapai veido vienu JavaScript komplektu no visa, ko lapa importē. Agrāk viena lapa `[kanals]` importēja visus 5 kanālu skatus, un čats lādēja arī foruma, pasākumu, projektu un uzdevumu kodu. Kopīgā daļa (grupa, tiesības, galvene, slēgtās grupas skats) ir `components/club/channel-page.tsx`. Pārbaudīts un neizdevās: `await import()` servera lapā komplektu nesadalīja.
- Foruma iepriekšielāde pēc lapas: `components/shell/usePrefetchAfterLoad.ts` sauc `router.prefetch(href, { kind: "full" })` pēc `load`. Agrāk `<Link prefetch>` to sāka uzreiz, un 61 KB foruma dati dalīja tīklu ar čata pirmo attēlu. Forums joprojām atveras bez ielādes skata (punkts 29).
- GIF fāzes: `components/gif/GifImage.tsx` (`blank`, `still`, `animated`), kustīgais tikai ar `IntersectionObserver`.
- Failu saišu kešs: `signAttachments` (`lib/files/attachment.ts`) servera atmiņā glabā parakstīto saiti 5 minūtes (saitei paliek vismaz 10 no 15 minūtēm), ne vairāk kā 2000 saites. Storage parakstīšana bija lēnākā čata lapas kārta (apmēram 350 ms). Drošība: kešu skatās tikai rindām, kuras lietotājs tikko izlasīja caur RLS. Storage politika `attachments_read` un tabulas politika `read_attachments` abas balstās uz `attachment_visible(id, auth.uid())`, tāpēc kešs nedod piekļuvi, kuras nav. Tikko augšupielādēts fails (servisa klients) kešā netiek likts (`cache: false`).

**Mērījumi** (produkcijas būve, ienācis demo kapteinis, Lighthouse mediāna no 3).

| Lapa | JS gzip bija, KB | tagad, KB | Lighthouse 390 px bija | tagad | 1440 px bija | tagad |
|---|---|---|---|---|---|---|
| `/g/vtdt-web/cats` | 322 | 273 | 81 | 82 | 98 | 99 |
| `/g/vaibo/forums` | 322 | 263 | 85 | 87 līdz 91 | 97 | 97 līdz 98 |
| `/g/vtdt-web/pasakumi` | 322 | 263 | 86 | 86 | 99 | 100 |

Pārējās lapas tagad: `/` 91 un 99, `/atklat` 90 un 99, balvas 89 un 100, Vaibo+ 89 un 99, Compilo 90 un 100. Laiks līdz saturam (LCP) datorā visām 12 galvenajām lapām ir no 188 līdz 1000 ms.

**Kas vēl nav izdarīts.** Čats telefonā Lighthouse simulācijā ir 82, mērķis 85. Lighthouse simulē 1,6 Mbit/s savienojumu un sadala to starp visu, kas sāk lādēties pirms pirmā ziņas attēla: fonti 135 KB (latviešu burtiem vajag `latin-ext`), JavaScript apmēram 270 KB, CSS 14 KB. Attēls pats ir 1 KB, bet nāk no Supabase ar jaunu savienojumu. Nākamie soļi ir BACKLOG sadaļas F punktā 34b.

**Kuru prasību tas izpilda.** Adriana piezīme 13.12.: lietotne liekas lēna (BACKLOG punkts 34).

**Kādi testi to pārbauda.** `lib/files/attachment.test.ts` (5 testi: kešs bez otra Storage pieprasījuma, paraksta tikai trūkstošos, atteikumu nekešo, pēc 5 minūtēm paraksta no jauna, vienāds ceļš vienreiz). Pilns `npm run test:e2e` pārbauda emoji, GIF, komandu palīgu, pārsūtīšanu, piespraušanu, ziņošanu, failu skatītāju, Cmd+K meklēšanu un profila kartīti, jo tie visi tagad ielādējas pēc vajadzības.

**Attēli.**
- 186. attēls. Emoji izvēlne čatā telefonā, ielādēta pēc vajadzības (`atteli/186-cats-emoji-390.png`).
- 187. attēls. Tā pati izvēlne datorā (`atteli/187-cats-emoji-1440.png`).
- 188. attēls. Cmd+K meklēšana telefonā (`atteli/188-cats-meklesana-390.png`).
- 189. attēls. Cmd+K meklēšana datorā virs čata (`atteli/189-cats-meklesana-1440.png`).

## 35. Kļūdu un drošības cikls: lomu gājiens klasei

**Ko tas dod lietotājam.** Klases lapas (uzdevumi, čats, iestatījumi) ir pārbaudītas katrai lomai: skolotājam, skolēnam, cilvēkam, kurš nav klasē, un viesim. Skolotājs redz pogu "Jauns uzdevums", Classroom paneli, iesniegumu skaitu un ielūguma kodu. Skolēns redz uzdevumus un tikai savu statusu. Svešinieks un viesis neredz ne uzdevumu nosaukumus, ne aprakstus. Iestatījumu lapu svešinieks un viesis nedabū vispār.

**Kā tas uzbūvēts.** Jauns tests `e2e/lomas-klase.spec.ts`. Skolotājs izveido klasi caur saskarni. Uzdevumus un skolēna iesniegumu tests ieliek tieši datubāzē, lai varētu pārbaudīt ļaunus ievaddatus: nosaukumā HTML ar `onerror`, emoji un 90 burti bez atstarpes, aprakstā un iesniegumā `<script>` un 300 burti bez atstarpes. Katra lapa tiek atvērta 390 un 1440 px platumā. Tests pārbauda, ka nav 500 kļūdas, Next kļūdu loga, konsoles kļūdu un horizontālas ritjoslas, ka `window.__xss` palika neiestatīts un ka HTML parādās kā teksts. Koda labojumi nebija vajadzīgi: visas pārbaudes izdevās pirmajā reizē, kad tests bija pareizs.

**Kuru prasību tas izpilda.** BACKLOG sadaļa K, "Lomu gājiens ar Playwright: viesis, biedrs, kapteinis, skolotājs, administrators". Skolotāja loma iepriekšējos K ciklos palika nepārbaudīta.

**Kādi testi to pārbauda.** `e2e/lomas-klase.spec.ts` (5 testi), pilns `npm run test:e2e`.

**Attēli.**
- 190. attēls. Skolotāja iesniegumu logs telefonā: uzdevuma nosaukums un skolēna iesniegums ar HTML ir parādīti kā teksts, garas rindas lūst (`atteli/190-klase-lomas-iesniegumi-html-390.png`).

## 36. Vaibo+ pirkšana ar Stripe

**Ko tas dod lietotājam.** Lietotājs Vaibo+ lapā spiež "Ieslēgt" un uzreiz nonāk Stripe apmaksas lapā. Lapa ir latviski, Vaibo krāsās un ar nosaukumu "Vaibo", un tajā prasa tikai e-pastu un karti. Pēc apmaksas lietotājs redz lapu ar Vaibiņu (noskaņa "mirklis"), tekstu "Vaibo+ ir ieslēgts", datumu, līdz kuram abonements ir spēkā, un pogu atpakaļ. Kad abonements ir, Vaibo+ lapas sadaļā "Cik tas maksā" parādās poga "Pārvaldīt abonementu". Tā atver Stripe klientu portālu: tur var atcelt abonementu, nomainīt karti un lejupielādēt rēķinus. Dāvināšana iet pa to pašu ceļu ar vienreizēju maksājumu.

**Kā tas uzbūvēts.** Servera darbība `startCheckout` (`lib/actions/plus.ts`) izveido Stripe Checkout sesiju ar iestatījumiem no `CHECKOUT_LOOK` (`lib/stripe.ts`): `locale: "lv"`, tikai karte, `branding_settings` ar fona krāsu `#15172b` un pogas krāsu `#ffcb3d` (uz tās Stripe liek tumšu tekstu ar pietiekamu kontrastu), `custom_text` ar testa kartes padomu. Apmaksu ieraksta funkcija `recordPaidInvoice` (`lib/stripe-sync.ts`), kas sauc datubāzes funkciju `record_payment`. To sauc divas vietas. Pirmā ir webhook `/api/stripe/webhook`, kas pārbauda Stripe parakstu. Otrā ir jaunā lapa `/vaibo-plus/paldies`, kas pati paņem Checkout sesiju no Stripe un pārbauda, ka sesija pieder ienākušajam lietotājam un ir apmaksāta. Tāpēc Vaibo+ ieslēdzas arī tad, ja webhook vēl nav atnācis. Dubults ieraksts neko nemaina, jo `payments.stripe_id` ir unikāls. Darbība `openBillingPortal` ņem `stripe_customer_id` no lietotāja paša rindas tabulā `subscriptions` (RLS politika `own_subs`) un atver Stripe Customer Portal. Ja Stripe kontā portāla iestatījumu nav, darbība tos izveido vienreiz: rēķini, kartes maiņa, atcelšana perioda beigās. Datubāze nav mainīta.

**Kuru prasību tas izpilda.** Klienta kartītes prasība par maksas abonementu un BACKLOG punkts 21 ar Adriana piezīmi 13.12. 13:54: viens solis līdz apmaksai, Vaibo krāsas, latviešu valoda, lapa ar Vaibiņu pēc apmaksas, atcelšana un rēķini ar vienu pogu.

**Kādi testi to pārbauda.** `e2e/stripe-pirkums.spec.ts` iet uz īstu Stripe testa režīmā. Jauns lietotājs spiež "Ieslēgt", aizpilda Stripe formu ar karti 4242 4242 4242 4242, redz "Vaibo+ ir ieslēgts" un Vaibiņu, pēc tam spiež "Pārvaldīt abonementu" un nonāk Stripe portālā. Tests izdevās gan ar lokālo webhook (`stripe listen`), gan bez tā. Testa beigās `scripts/test-cleanup.ts` atceļ testa abonementu Stripe un izdzēš testa maksājumus. Tāpat palaisti `e2e/vaibo-plus.spec.ts` un `e2e/flow.spec.ts`.

**Attēli.**
- 191. attēls. Stripe apmaksas lapa ar Vaibo krāsām, datorā (`atteli/191-stripe-checkout-1440.png`).
- 192. attēls. Lapa "Vaibo+ ir ieslēgts" ar Vaibiņu, datorā (`atteli/192-vaibo-plus-ieslegts-1440.png`).
- 193. attēls. Tā pati lapa telefonā (`atteli/193-vaibo-plus-ieslegts-390.png`).
- 194. attēls. Poga "Pārvaldīt abonementu" Vaibo+ lapā telefonā (`atteli/194-vaibo-plus-parvaldit-390.png`).
- 195. attēls. Stripe klientu portāls ar abonementu un rēķiniem (`atteli/195-stripe-portals-1440.png`).

## 37. Vaibo Compilo: C un C++ pārlūkā, abonementa klienta maiņa

**Ko tas dod lietotājam.** Vaibo Compilo sarakstā C un C++ vairs nav atzīmētas ar "drīz". Lietotājs, arī viesis bez konta, izvēlas C vai C++, raksta programmu un spiež "Palaist". Pirmajā reizē pārlūks ielādē kompilatoru, un statusa rindā redzams, cik megabaitu no 104 jau ielādēts. Pēc tam kompilators paliek pārlūka kešā. Programma lasa ievades lauku ar `scanf` vai `std::cin`, un izvade parādās uzreiz pa rindām. Kompilācijas kļūda rāda faila nosaukumu, rindu un kolonnu, piemēram `main.cpp:4:30: error`. Bezgalīgs cikls tiek apturēts pēc 10 sekundēm vai ar pogu "Apturēt", tāpat kā citās valodās.

**Kā tas uzbūvēts.** Jauns fails `lib/compilo/runner-clang.ts` satur C un C++ darbinieku (Web Worker) smilškastē `/compilo-runner`. Darbinieks ielādē `@yowasp/clang` 22 (Clang un LLD kā WebAssembly, ISC licence) no jsDelivr piespraustas versijas mapes. Kompilators uztaisa `wasm32-wasi` programmu ar `-O1 -fno-exceptions`. Programmu palaiž tas pats darbinieks ar pašu rakstītu WASI daļu, kurā ir tikai izvade (1 un 2), ievade (0), pulkstenis, nejauši skaitļi un iziešana. Failu, mapju un tīkla funkciju nav: tās atgriež kļūdu 52 ("nav atbalstīts"), tāpēc `fopen` atgriež `NULL`. Izvades deskriptoriem nav `fd_seek` tiesību, tāpēc C bibliotēka tos uzskata par termināli un izvada katru rindu uzreiz. Smilškastes CSP (`runnerCsp` failā `lib/compilo/runner-html.ts`) papildus `/compilo-vendor/` atļauj tikai šo vienu jsDelivr mapi. C un C++ dala vienu darbinieku, lai kompilators ielādējas vienreiz. Ielādes gaitu darbinieks sūta kā ziņu `progress`, `useRunner` to saglabā reizi 5 MB, un `OutputPanel` rāda "Ielādē N no 104 MB". Pirms būves pārbaudīts: jsDelivr atdod visus failus ar `access-control-allow-origin: *` un gada kešu. `public/` mapē 104 MB netiek likti Vercel izmēra dēļ.

Otrā daļa ir datubāzes migrācija v35 (`20261213190000_v35_payment_customer_core.sql`). Funkcija `record_payment` tagad atjauno `subscriptions.stripe_customer_id`, ja lietotājs nopērk jaunu abonementu ar citu Stripe klientu. Bez tā poga "Pārvaldīt abonementu" atvērtu veco klientu. Ja rēķinā klienta nav, `lib/stripe-sync.ts` sūta `null`, un funkcija patur saglabāto klientu.

**Kuru prasību tas izpilda.** BACKLOG punkts 31 (Adriana lēmums 08.12. 09:20): C un C++ ar Clang kā WebAssembly pārlūkā, kompilators ielādējas tikai pēc valodas izvēles, paliek kešā, ielādes laikā rāda izmēru un gaitu. BACKLOG punkts 21 un 36. cikla drošības audita atliktā piezīme par `stripe_customer_id`.

**Kādi testi to pārbauda.** `e2e/compilo.spec.ts` tests "C un C++ kompilē pārlūkā" palaiž C piemēru ar ievadi "Ilze" un C++ piemēru ar ievadi "Toms". Tas pārbauda kļūdu ar `main.cpp:3`. Tas arī pārbauda, ka `fopen("/etc/passwd")` neizdodas un bezgalīgs cikls tiek apturēts. Vienībtests `lib/compilo/compilo.test.ts` pārbauda, ka CSP `connect-src` ir tieši `/compilo-vendor/` un viena Clang mape. DB tests 229 pārbauda klienta maiņu A uz B, `NULL` klientu un dubultu maksājumu. Palaisti arī `compilo-smilskaste`, `compilo-saglabat`, `stripe-pirkums` un `flow`, kopā 13 no 13.

**Attēli.**
- 196. un 197. attēls. C kompilatora ielāde ar gaitu statusa rindā, telefonā un datorā (`atteli/196-compilo-c-ielade-390.png`, `atteli/197-compilo-c-ielade-1440.png`).
- 198. un 199. attēls. C piemēra izvade ar ievadi "Ilze" (`atteli/198-compilo-c-390.png`, `atteli/199-compilo-c-1440.png`).
- 200. un 201. attēls. C++ kompilācijas kļūda ar rindas numuru (`atteli/200-compilo-cpp-kluda-390.png`, `atteli/201-compilo-cpp-kluda-1440.png`).

## 38. Vaibo Compilo: SQL ar PostgreSQL pārlūkā

**Ko tas dod lietotājam.** Compilo valodu sarakstā ir jauna valoda "SQL". Lietotājs, arī viesis, raksta vaicājumus failā `query.sql` un spiež "Palaist" vai Cmd/Ctrl+Enter. Datubāze ir īsts PostgreSQL 17, tāpēc strādā primārās un ārējās atslēgas, `create function` ar `plpgsql`, trigeri un skati. `SELECT` rezultāts parādās tabulā ar rindu skaitu un izpildes laiku. Kļūda rāda PostgreSQL tekstu, piemēram `violates foreign key constraint`, un rindu "DETAĻAS". Virs izvades sadaļā "Tabulas" redzamas visas tabulas ar kolonnām, tipiem un atzīmēm PK un FK, zem tām funkcijas. Tabulas un dati paliek arī pēc lapas pārlādes. Poga "Atiestatīt datubāzi" izdzēš visu un sāk no tukšas datubāzes.

**Kā tas uzbūvēts.** PostgreSQL darbojas kā WebAssembly ar bibliotēku PGlite 0.6.3 (Apache-2.0). Skripts `scripts/compilo-vendor.ts` nokopē tās 15 failus (16 MB) uz `public/compilo-vendor/pglite/`, un tie ielādējas tikai tad, kad lietotājs atver SQL. SQL darbinieks (`lib/compilo/runner-sql.ts`) darbojas tajā pašā smilškastē `/compilo-runner` kā Python un C. Tā CSP nav mainīts. Smilškastei ir tukša izcelsme un nav savas krātuves, tāpēc datubāze dzīvo atmiņā. Pēc katras izdevušās palaišanas darbinieks sūta lapai saspiestu datu mapi (`dumpDataDir`, ap 4,4 MB). Lapa to glabā pārlūka IndexedDB (`lib/compilo/sql-store.ts`) ar lietotāja id kā atslēgu un nākamajā palaišanā atsūta atpakaļ. Ja vaicājums neizdodas, PostgreSQL atceļ visu palaišanu, un saglabātā datubāze nemainās. Lapa pieņem tabulu un momentuzņēmumu tikai no SQL palaišanas, pārbauda to formu (`parseSqlTable`, `parseSqlSchema`) un rāda šūnas kā tekstu. Rezultātā ir ne vairāk kā 500 rindu, 100 kolonnu un 1000 zīmju šūnā. Svešs SQL no kopīgotas saites darbojas pagaidu datubāzē un lietotāja datubāzi nemaina. Migrācija v36 (`20261213200000_v36_compilo_sql_core.sql`) ļauj saglabāt SQL koda gabalus (`compilo_snippets.language = 'sql'`).

**Kuru prasību tas izpilda.** BACKLOG punkts 32, pirmā daļa: SQL valoda Compilo lapā, sava PostgreSQL datubāze pārlūkā, saglabāta IndexedDB, rezultātu tabula ar rindu skaitu un laiku, PostgreSQL kļūdas teksts, sānjosla "Tabulas" un "Funkcijas", funkcijas strādā, "Atiestatīt". Klienta kartītes TL-E0EBB431 prasība par relācijām: skolēni Vaibo iekšā mācās primārās un ārējās atslēgas.

**Kādi testi to pārbauda.** `e2e/compilo-sql.spec.ts` izveido 2 tabulas ar PRIMARY KEY un FOREIGN KEY, ievieto rindu ar neesošu ārējo atslēgu un redz PostgreSQL kļūdu, izveido un izsauc `plpgsql` funkciju, pārlādē lapu un tabulas ir vietā, beigās atiestata datubāzi. Vienībtesti `lib/compilo/compilo.test.ts` pārbauda SQL valodas aizstājvārdus, PGlite ielādi tikai no `/compilo-vendor/` un ziņu formas pārbaudi. DB tests 230 pārbauda, ka `sql` der un `ruby` nē.

**Attēli.**
- 202. un 203. attēls. SQL ar divām tabulām, funkciju un rezultātu tabulu, telefonā un datorā (`atteli/202-compilo-sql-390.png`, `atteli/203-compilo-sql-1440.png`).
- 204. un 205. attēls. Ārējās atslēgas kļūda (`atteli/204-compilo-sql-kluda-390.png`, `atteli/205-compilo-sql-kluda-1440.png`).

## 39. Vaibo Compilo SQL: vēsture, ER shēma, eksports un imports

**Ko tas dod lietotājam.** Sadaļā "Tabulas" ir divas pogas: "Saraksts" rāda tabulas kā līdz šim, "Shēma" rāda ER diagrammu. Diagrammā katra tabula ir kaste ar kolonnām, tipiem un atzīmēm PK un FK, un līnija ar bultu ved no ārējās atslēgas uz tabulu, uz kuru tā norāda. Sadaļa "Vēsture" glabā pēdējos 20 vaicājumus, kas izpildījās bez kļūdām. Klikšķis uz vaicājuma ieliek to redaktorā. Poga "Eksportēt .sql" lejupielādē failu `vaibo-datubaze.sql` ar visām tabulām, datiem, funkcijām un atslēgām. Poga "Importēt .sql" izpilda izvēlēto failu (līdz 2 MB) lietotāja paša datubāzē, tāpēc darbu var pārnest uz citu datoru vai iedot klasesbiedram.

**Kā tas uzbūvēts.** Eksportu veido īsts `pg_dump` no bibliotēkas `@electric-sql/pglite-tools` 0.5.3 (Apache-2.0, 0,76 MB WebAssembly). Skripts `scripts/compilo-vendor.ts` to nokopē uz `public/compilo-vendor/pglite-tools/`, un SQL darbinieks to ielādē tikai pēc pogas "Eksportēt .sql". Darbinieks izsauc `pg_dump --no-owner --no-privileges --inserts` un sūta tekstu lapai (ne vairāk kā 5 MB). Lapa no teksta izveido failu pārlūkā, serverī nekas nenonāk. Imports izmet psql komandas, kas sākas ar `\`, un beigās pievieno `reset all`, jo `pg_dump` fails iestata tukšu `search_path`. Vēsture glabājas pārlūka `localStorage` atslēgā `compilo:sql-history:<lietotāja id>` (`lib/compilo/sql-history.ts`). Viesa vēsture glabājas tikai cilnes `sessionStorage`, jo skolas datoru izmanto daudzi viesi. Sveša koda gabala vaicājumi vēsturē nenonāk. Lapa lejupielādē failu tikai tad, ja lietotājs spieda "Eksportēt .sql", un statuss pasaka, ja eksports vai imports neizdevās. ER diagrammas izkārtojumu aprēķina tīra funkcija `erLayout` (`lib/compilo/er-layout.ts`): kastes divās kolonnās, ne vairāk kā 30 tabulu, SVG mērogojas līdz paneļa platumam (`components/compilo/SqlEr.tsx`). Datubāze nav mainīta.

**Kuru prasību tas izpilda.** BACKLOG punkts 32, otrā daļa: "Vēsture" ar iepriekšējiem vaicājumiem, "Eksportēt .sql", "Importēt .sql" un ER shēmas skats no tabulām un ārējām atslēgām. Klienta kartītes TL-E0EBB431 prasība par rezerves kopijām: lietotājs var lejupielādēt savas datubāzes kopiju.

**Kādi testi to pārbauda.** `e2e/compilo-sql.spec.ts` otrais tests izveido 2 tabulas ar ārējo atslēgu, redz vaicājumu vēsturē, ieslēdz "Shēma" un redz "2 tabulas, 1 saite", eksportē failu un pārbauda `CREATE TABLE` un `INSERT`, atiestata datubāzi, importē to pašu failu, redz statusu "vaibo-datubaze.sql importēts." un ar `join` atrod datus. Vienībtesti `lib/compilo/sql-history.test.ts` (4) pārbauda vēstures secību, dublikātus, 20 ierakstu robežu un importa sagatavošanu. `lib/compilo/er-layout.test.ts` (5) pārbauda kastu izvietojumu, saites un 30 tabulu robežu.

**Attēli.**
- 206. un 207. attēls. ER shēma telefonā un datorā (`atteli/206-compilo-sql-shema-390.png`, `atteli/207-compilo-sql-shema-1440.png`).
- 208. un 209. attēls. Vēsture un pogas "Eksportēt .sql" un "Importēt .sql" (`atteli/208-compilo-sql-vesture-390.png`, `atteli/209-compilo-sql-vesture-1440.png`).

## 40. Kļūdu un drošības cikls: Compilo SQL un C, vecs Stripe rēķins

**Ko tas dod lietotājam.** Lietotājs nevar ar sava koda palīdzību kaitēt Vaibo lapai vai citiem. Ja tabulas, kolonnas vai funkcijas nosaukumā ir HTML vai skripts, Compilo to rāda kā parastu tekstu sarakstā, ER shēmā, rezultātu tabulā un vēsturē. SQL datubāze pārlūkā nevar palaist programmas un lasīt datora failus. C programma nevar atvērt failus. Vaibo+ abonements vairs nevar "atiet atpakaļ", ja Stripe vēlu atkārtoti atsūta vecu rēķinu.

**Kā tas uzbūvēts.** Migrācija v37 (`supabase/migrations/20261213203000_v37_payment_replay_core.sql`) maina funkciju `record_payment`. Ja tas pats Stripe maksājums atnāk otrreiz, funkcija neko nemaina. Ja rēķina perioda beigas ir agrākas par jau saglabātajām, maksājums tiek ierakstīts tabulā `payments`, bet abonementa klients, abonementa ID, statuss un `plus_until` paliek kā bija. Abonementa rinda tiek bloķēta ar `FOR UPDATE`, lai divi vienlaicīgi webhook neiejauktos viens otrā. Funkcijas parakstu nemainīja, tāpēc `lib/stripe-sync.ts` strādā kā iepriekš. Compilo kods nav mainīts, jo jaunie testi kļūdas neatrada.

**Kuru prasību tas izpilda.** BACKLOG sadaļa K: ļauni ievaddati, smilškaste un maksājumu drošība. Klienta kartītes TL-E0EBB431 prasība par maksas abonementu. Atvērtais audita punkts no 37. nodaļas par vecu rēķinu.

**Kādi testi to pārbauda.** Jaunais `e2e/compilo-launi.spec.ts` (4 testi): HTML un emoji tabulu, kolonnu un funkciju nosaukumos un vērtībās parādās kā teksts un `window.__xss` netiek iestatīts; `COPY FROM PROGRAM`, `pg_read_file` un `create extension dblink` neko neatklāj, un neizdevusies palaišana neko nesaglabā; JavaScript ar viltotu `sql` ziņu nemaina SQL datubāzi; C programmai `fopen("/etc/passwd")` atgriež `NULL`, un HTML izvadē ir teksts. DB tests 231 pārbauda, ka vecs rēķins pēc jaunāka nemaina klientu, abonementu, statusu un `plus_until`, bet jaunāks rēķins pēc tam pagarina. DB tests 232 pārbauda, ka tas pats Stripe ID otrreiz neko nemaina.

**Attēli.** Saskarne nav mainīta, jaunu attēlu nav.

## 41. Vaibo Compilo SQL: datubāze mākonī

**Ko tas dod lietotājam.** Ielogota lietotāja SQL datubāze tagad glabājas arī mākonī. Skolēns var izveidot tabulas skolas datorā un mājās atvērt Compilo, izvēlēties SQL un redzēt tās pašas tabulas un datus. Statusa rindā parādās "Datubāze ielādēta no mākoņa.". Poga "Atiestatīt datubāzi" izdzēš arī mākoņa kopiju, un otrs dators pēc pārlādes arī sāk ar tukšu datubāzi un rāda "Datubāze atiestatīta citā pārlūkā.". Ja mākonis nav pieejams, darbs turpinās ar šī pārlūka datubāzi. Viesa datubāze paliek tikai viņa pārlūkā.

**Kā tas uzbūvēts.** Migrācija v38 (`supabase/migrations/20261213210100_v38_compilo_sql_cloud_rls.sql`) izveido privātu Supabase Storage spaini `compilo-sql` ar 20 MB limitu un tikai `application/gzip` failiem. Katram lietotājam ir viens fails `<lietotāja id>/main.tar.gz`. Četras politikas (lasīt, ievietot, mainīt, dzēst) atļauj tikai šo precīzo ceļu ar funkciju `compilo_sql_own_path`, tāpēc cits lietotājs failu neredz un savā mapē citus failus ielikt nevar. Fails ir PGlite momentuzņēmums (`dumpDataDir("gzip")`), tas pats, ko jau glabā IndexedDB. Loģika ir `lib/compilo/sql-cloud.ts` un āķī `components/compilo/useSqlCloud.ts`. Pārlūks `localStorage` atceras, vai tam ir neaugšupielādētas izmaiņas un kuru mākoņa versiju (eTag) tas pēdējo redzēja. Atverot SQL, tīra funkcija `planCloudSync` izlemj: augšupielādēt (šeit ir jaunākas izmaiņas), lejupielādēt (mākonī ir cita versija), izdzēst vietējo (citā datorā datubāze atiestatīta) vai neko. Pēc katras palaišanas ar SQL tekstu jaunākais momentuzņēmums aiziet mākonī ar 3 sekunžu aizturi. Tukša palaišana (tabulu nolasīšana atverot) neko neaugšupielādē, jo datubāzi nemaina.

**Kuru prasību tas izpilda.** BACKLOG punkts 32: "saglabāta IndexedDB un kā momentuzņēmums Supabase Storage, lai darbs ir pieejams no cita datora". Klienta kartītes TL-E0EBB431 prasība par rezerves kopijām.

**Kādi testi to pārbauda.** `e2e/compilo-sql-makonis.spec.ts` ielogojas, izveido tabulu `makonis` un sagaida augšupielādi. Otrs pārlūka konteksts ar to pašu sesiju, bet tukšu IndexedDB un `localStorage`, redz "Datubāze ielādēta no mākoņa.", tabulu un tās datus. Tad tas atiestata datubāzi, un pirmais konteksts pēc pārlādes redz "Datubāze atiestatīta citā pārlūkā." un "Tabulas (0)". Vienībtesti `lib/compilo/sql-cloud.test.ts` (5) pārbauda visus `planCloudSync` gadījumus un faila ceļu. Uzbrukuma skripts `npm run db:attack` pārbauda, ka svešu failu nevar nolasīt un ierakstīt.

**Attēli.**
- 210. attēls. Datubāze ielādēta no mākoņa telefonā (`atteli/210-compilo-sql-makonis-390.png`).
- 211. attēls. Datubāze pēc atiestatīšanas citā datorā (`atteli/211-compilo-sql-makonis-1440.png`).

## 42. Vaibo Compilo SQL: skolotājs redz skolēnu datubāzes

**Ko tas dod lietotājam.** Klases skolotājs kanālā "uzdevumi" spiež "Skolēnu SQL darbi" un atver lapu `/g/<klase>/sql`. Tur katram skolēnam ir kartīte: tabulas ar kolonnām, primārajām un ārējām atslēgām, laiks kopš pēdējās palaišanas un pēdējie 10 vaicājumi. Skolēns Compilo SQL skatā redz tekstu "Klases skolotāji redz tavu tabulu sarakstu un pēdējos 10 vaicājumus.", tāpēc viņš zina, kas tiek rādīts. Skolēns un parastas grupas kapteinis šo lapu atvērt nevar. Pēc "Atiestatīt datubāzi" skolotājs skolēna tabulas vairs neredz.

**Kā tas uzbūvēts.** Migrācija v39 (`supabase/migrations/20261213220000_v39_compilo_sql_status_core.sql` un `_rls.sql`) izveido tabulu `compilo_sql_status`: viena rinda katram lietotājam ar `tables` un `queries` (jsonb) un `updated_at`. Funkcija `vaibo_compilo_sql_status_ok` pārbauda formu: līdz 50 tabulām, 100 kolonnām, 10 vaicājumiem pa 2000 zīmēm un 64 KB kopā. Pārlūks raksta tikai ar `rpc_save_compilo_sql_status` un dzēš ar `rpc_clear_compilo_sql_status`. Skolotājs lasa ar `rpc_class_sql_status(p_club)`, kas atgriež klases skolēnus un viņu kopsavilkumus tikai klases skolotājam vai globālajam administratoram, citiem kļūda 42501. Pārlūkā `lib/compilo/sql-status.ts` sagatavo kopsavilkumu no sānjoslas "Tabulas" un "Vēstures", un āķis `components/compilo/useSqlStatus.ts` to sūta 3 sekundes pēc palaišanas, ja tas ir mainījies. Sūta tikai klases skolēns (`isClassStudent` lapā `/compilo`). Kopīgota sveša koda palaišana neko nesūta. Lapa ir `app/(app)/g/[slug]/sql/page.tsx` ar kartīti `components/compilo/StudentSqlCard.tsx`. Migrācija v39b (`20261213220200_v39b_compilo_sql_status_leave_core.sql`) ar trigeri uz `club_members` izdzēš kopsavilkumu, kad skolēns iziet no pēdējās klases, kļūst par skolotāju vai ienāk jaunā klasē, lai jaunās klases skolotājs neredz vecos vaicājumus. Saglabāšana notiek ne biežāk kā reizi 2 sekundēs. Demo klasē 2 skolēniem ir demo kopsavilkumi (`npm run demo:class`, `is_demo`).

**Kuru prasību tas izpilda.** BACKLOG punkts 32: "Klases grupā skolotājs redz skolēnu sarakstu, katra skolēna tabulas un pēdējos vaicājumus (skolēnam tas ir skaidri pateikts)". Klienta kartītes TL-E0EBB431 prasība par biedru relācijām un vairākiem administratoriem (klasē var būt līdz 5 skolotājiem, visi redz to pašu).

**Kādi testi to pārbauda.** `e2e/compilo-sql-klase.spec.ts` (4 testi): skolotājs izveido klasi, divi skolēni ienāk, katrs Compilo redz paziņojumu un izveido tabulu, skolotājs redz abas kartītes ar tabulām un vaicājumiem, skolēns lapā redz "Skolēnu SQL darbus redz tikai klases skolotāji.". DB testi 233 līdz 240 pārbauda: skolotājs un globālais administrators redz 2 skolēnus, skolēns, grupas kapteinis un viesis saņem 42501, nederīga forma un pārāk liels apjoms tiek atteikti, skolēns nevar nolasīt cita skolēna rindu ne caur tabulu, ne caur funkciju, dzēšana skar tikai savu rindu, izstāšanās un ienākšana jaunā klasē izdzēš kopsavilkumu, otrs saglabājums 2 sekunžu laikā neko nemaina. Vienībtesti `lib/compilo/sql-status.test.ts` (4) pārbauda apgriešanu, emocijzīmes nosaukumos, 60 KB robežu un nederīgu datu atmešanu.

**Attēli.**
- 212. attēls. Skolēnu SQL darbi telefonā (`atteli/212-compilo-sql-klase-390.png`).
- 213. attēls. Skolēnu SQL darbi datorā ar diviem skolēniem (`atteli/213-compilo-sql-klase-1440.png`).

## 43. Vaibo Compilo SQL: uzdevums ar automātisku pārbaudi

**Ko tas dod lietotājam.** Klases skolotājs uzdevuma kartītē spiež "SQL pārbaude" un ieraksta divas lietas: sākuma SQL (tabulas un dati) un pareizo vaicājumu. Pārlūks abus izpilda pagaidu PostgreSQL datubāzē un parāda gaidīto rezultāta tabulu. Ja SQL ir kļūda, skolotājs redz PostgreSQL tekstu, un pārbaude netiek saglabāta. Var atzīmēt "Rindu secība ir svarīga". Skolēns tajā pašā uzdevumā spiež "Risināt SQL", raksta vaicājumu, izpilda to ar "Izpildīt" vai Cmd/Ctrl+Enter un redz rezultātu. Poga "Pārbaudīt" salīdzina rezultātu ar gaidīto. Ja tas sakrīt, darbs tiek iesniegts ar skolēna vaicājumu kā tekstu. Ja nesakrīt, skolēns redz iemeslu: kolonnas, rindu skaits vai rindas. Skolēna paša Compilo datubāze netiek mainīta, jo uzdevums izpildās atsevišķā smilškastē.

**Kā tas uzbūvēts.** Migrācija v40 (`supabase/migrations/20261213230000_v40_assignment_sql_check_core.sql` un `_rls.sql`) izveido tabulu `assignment_sql_checks` (uzdevums, `setup_sql`, `expected` jsonb ar kolonnām un rindām, `ordered`) un ātruma žurnālu `assignment_sql_check_log`. Abām tabulām ir RLS bez politikām, pārlūks tās tieši nelasa. Skolotājs raksta ar `rpc_set_sql_check` un `rpc_clear_sql_check`, gaidīto rezultātu lasa ar `rpc_sql_check_expected`. Klases biedrs saņem tikai sākuma SQL ar `rpc_sql_check_setup`. Skolēns sūta savu rezultātu uz `rpc_check_sql_assignment`, un salīdzināšana notiek datubāzē, tāpēc gaidītais rezultāts skolēna pārlūkā nenonāk. Bez `ordered` rindas salīdzina kā multikopu. Limits ir 60 pārbaudes 10 minūtēs. Migrācija v40b (`20261213230200_v40b_assignment_sql_check_submit_rls.sql`) aizliedz parasto iesniegšanu uzdevumam ar pārbaudi, tāpēc iesniegums šādā uzdevumā vienmēr nozīmē izietu pārbaudi. Pārlūkā `lib/compilo/sql-task.ts` ņem pēdējo rezultāta tabulu un pārveido to pārbaudes formā. `components/assignments/useSqlTask.ts` katrai izpildei notīra smilškastes datubāzi un izpilda sākuma SQL kopā ar vaicājumu. Logi ir `SqlCheckSheet.tsx` (skolotājs) un `SqlSolveSheet.tsx` (skolēns).

**Kuru prasību tas izpilda.** BACKLOG punkts 32: skolotājs "var dot SQL uzdevumu ar automātisku pārbaudi pret gaidīto rezultātu".

**Kādi testi to pārbauda.** `e2e/compilo-sql-uzdevums.spec.ts` (4 testi): skolotājs izveido klasi un uzdevumu, kļūdains sākuma SQL netiek saglabāts, skolēns ar nepareizu vaicājumu redz iemeslu, ar pareizu vaicājumu citā rindu secībā redz "Pareizi", skolotājs redz iesniegumu ar vaicājumu. DB testi 241 līdz 253 pārbauda tiesības (skolēns nevar iestatīt pārbaudi un nolasīt gaidīto, svešs neredz sākuma SQL, skolotājs nepārbauda), visus 3 iemeslus, secību, ātruma limitu, formu un izmēru, klases ierobežojumu, kaskādes dzēšanu un to, ka parastā iesniegšana uzdevumam ar pārbaudi tiek atteikta. Vienībtesti `lib/compilo/sql-task.test.ts` (10). `scripts/attack/cases-classes.ts` papildināts ar 13 tiešiem mēģinājumiem.

**Attēli.**
- 214. attēls. Skolotāja SQL pārbaude telefonā (`atteli/214-compilo-sql-uzdevums-skolotajs-390.png`).
- 215. attēls. Skolotāja SQL pārbaude ar gaidīto tabulu datorā (`atteli/215-compilo-sql-uzdevums-skolotajs-1440.png`).
- 216. attēls. Skolēna risinājums ar "Pareizi" telefonā (`atteli/216-compilo-sql-uzdevums-skolens-390.png`).
- 217. attēls. Skolēna risinājums datorā (`atteli/217-compilo-sql-uzdevums-skolens-1440.png`).

## 44. Vaibo Compilo SQL: vairākas datubāzes un mācību ieteikums

**Ko tas dod lietotājam.** Compilo SQL skatā virs redaktora ir datubāzu josla. Sākumā tajā ir viena datubāze "Galvenā". Poga "Jauna datubāze" izveido tukšu "Datubāze 2" un uzreiz to atver, tāpēc skolēns var sākt jaunu tēmu, neizdzēšot iepriekšējās tabulas. Kopā var būt 3 datubāzes, pēc tam poga vairs nav spiežama. Katrai datubāzei ir savas tabulas, sava "Vēsture" un sava mākoņa kopija, tāpēc citā datorā parādās visas trīs. Papildu datubāzi var izdzēst ar pogu "Dzēst". Galveno datubāzi var tikai atiestatīt. Klases skolotājs redz tikai skolēna galveno datubāzi, un skolēnam to pasaka paziņojums. Labajā pusē zem tabulām ir "Ieteikums": nākamais solis pēc tā, kas datubāzē jau ir. Tukšai datubāzei tā ir tabula ar primāro atslēgu, tad ārējā atslēga, tad JOIN un funkcija, tad skats vai trigeris. Piemērā ir lietotāja paša tabulu nosaukumi, un poga "Ielikt redaktorā" to ieliek redaktorā.

**Kā tas uzbūvēts.** `lib/compilo/sql-databases.ts` glabā datubāzu sarakstu localStorage (`compilo:sql:dbs:<īpašnieks>`). Vietas ir fiksētas: `main`, `db2`, `db3`. Galvenās datubāzes atslēga IndexedDB un vēsturē ir tikai īpašnieks, tāpēc līdzšinējie dati paliek vietā. Pārējām atslēga ir `<īpašnieks>:db2`. Mākonī katra datubāze ir savs fails `<lietotāja id>/<vieta>.tar.gz` spainī `compilo-sql`. Migrācija v41 (`supabase/migrations/20261213240000_v41_compilo_sql_slots.sql`) maina `compilo_sql_own_path`: tā atļauj tikai šos 3 nosaukumus savā mapē, tātad kontam spainī ir ne vairāk kā 60 MB. Atverot SQL, `useSqlCloud.remoteFiles` nolasa mākoņa failu sarakstu, un `mergeRemoteSlots` pievieno sarakstam datubāzes no cita datora. Pārslēdzot datubāzi, smilškaste tiek notīrīta un ielādē izvēlētās datubāzes momentuzņēmumu. Ieteikumu izvēlas `lib/compilo/sql-tips.ts` no sānjoslas shēmas (tabulas, primārās un ārējās atslēgas, funkcijas). Saskarne ir `components/compilo/SqlDatabases.tsx` un `SqlTipCard.tsx`.

**Kuru prasību tas izpilda.** BACKLOG punkts 32: pogas "Jauna datubāze" un "mācību ieteikums". Ar šo nodaļu punkts 32 ir pabeigts.

**Kādi testi to pārbauda.** `e2e/compilo-sql-datubazes.spec.ts`: viesis izveido tabulu galvenajā datubāzē, ieteikums mainās no "tabula" uz "ārējā atslēga", "Ielikt redaktorā" ieliek piemēru, otrajā datubāzē ir citas tabulas, pēc pārlādes saraksts paliek, ceturtā datubāze nav atļauta, dzēšana atgriež galveno. `e2e/compilo-sql-makonis.spec.ts` 2. tests: otrā datubāze parādās citā pārlūkā no mākoņa un dzēšana izdzēš mākoņa failu. Vienībtesti `lib/compilo/sql-databases.test.ts` (5), `lib/compilo/sql-tips.test.ts` (6) un `sql-cloud.test.ts` (faila ceļš katrai vietai). `scripts/attack/cases-compilo-sql.ts` pievieno `npm run db:attack` 6 mēģinājumus: fails `db4` un cits nosaukums savā mapē, svešās mapes `db2` augšupielāde, `db3` pārrakstīšana, lejupielāde un dzēšana. Visi tiek atteikti, kopā 501 no 501. Drošības audits atrada 2 vidējas kļūdas: pārslēgšanās laikā svešs koda gabals varēja ierakstīt rezultātu lietotāja datubāzē, un viesa datubāzu saraksts palika localStorage. Abas ir izlabotas. Palaišana tagad atceras datubāzi brīdī, kad SQL aiziet uz smilškasti, un atvēršanas laikā "Palaist" nav spiežama. Viesa saraksts glabājas sessionStorage.

**Attēli.**
- 218. attēls. Ieteikums pēc pirmās tabulas telefonā (`atteli/218-compilo-sql-ieteikums-390.png`).
- 219. attēls. Ieteikums datorā (`atteli/219-compilo-sql-ieteikums-1440.png`).
- 220. attēls. Datubāzu josla ar "Datubāze 2" telefonā (`atteli/220-compilo-sql-datubazes-390.png`).
- 221. attēls. Datubāzu josla datorā (`atteli/221-compilo-sql-datubazes-1440.png`).

## 45. Kļūdu un drošības cikls 15: iziešana no grupas

**Ko tas dod lietotājam.** Grupas biedrs lapā "Grupas iestatījumi" redz pogu "Iziet no grupas" (klasē "Iziet no klases"). Pēc pirmā spiediena parādās paskaidrojums, ka ziņas paliks, un divas pogas: "Iziet no grupas" un "Palikt". Pēc iziešanas lietotājs nonāk sākumlapā, un grupā atkal redzama poga "Iekšā". Vienīgais grupas kapteinis iziet nevar, kamēr grupā ir citi biedri, un redz tekstu "Vispirms iecel citu administratoru". Ja kapteinis grupā ir viens, viņš var iziet, un grupa paliek bez biedriem. Galvenajā grupā "Vaibo" pogas nav, jo tajā ir visi lietotāji.

**Kā tas uzbūvēts.** Servera darbība `leaveClub` (`lib/actions/clubs.ts`) un datubāzes funkcija `rpc_leave_club` bija jau no pirmās nakts, bet saskarnē nebija pogas. Jaunais komponents `components/club/settings/LeaveClub.tsx` izsauc `leaveClub` un pēc tam pāriet uz `/`. Kanāls "iestatījumi" agrāk bija redzams tikai kapteinim. Tagad `lib/club-settings-link.ts` to rāda arī katram biedram, izņemot galveno grupu, citādi biedrs pogu neatrastu. Lapa `app/(app)/g/[slug]/iestatijumi/page.tsx` pogu rāda biedram, kas nav kapteinis, zem teksta par iestatījumiem un kapteinim atsevišķā sadaļā lapas beigās. Noteikumus pārbauda datubāze: `rpc_leave_club` un trigeris `guard_member_change` aptur galveno grupu un pēdējo administratoru, tāpēc poga nevar apiet šos noteikumus.

**Atrastā kļūda.** Testā vienīgais kapteinis redzēja "Neizdevās. Pamēģini vēlreiz." pareizā teksta vietā. Servera darbības rādīja datubāzes tekstu tikai tad, ja tajā ir garumzīmes, un 27 latviski teksti bez garumzīmēm tika noslēpti. Jaunais `lib/actions/db-message.ts` tos pazīst pēc saraksta, un to lieto `clubs.ts`, `club-settings.ts` un `assignments.ts`. Vienībtesti `lib/actions/db-message.test.ts` (4).

**Pārējās pārbaudes šajā ciklā.** `npm run db:attack` palaists atsevišķi, kā bija paredzēts pēc 11. cikla: 501 mēģinājums, visi atteikti. `npm audit` atrada 0 ievainojamību. Git vēsturē nav Stripe, Supabase servisa, webhook un GitHub atslēgu paraugu, repozitorijā ir tikai `.env.example`. Pilns `npm run test:e2e` palaists kā K ciklā.

**Kuru prasību tas izpilda.** BACKLOG sadaļa K: atstātā kļūda "`leaveClub` bez pogas saskarnē" no nakts 4 3., 5. un 10. cikla. Klienta kartīte TL-E0EBB431 prasa biedru un grupu relāciju pārvaldību, un iziešana ir tās daļa.

**Kādi testi to pārbauda.** `e2e/iziet-no-grupas.spec.ts` (3 testi): vienīgais kapteinis ar vienu biedru grupā saņem kļūdu un paliek grupā, biedrs 390 un 1440 px iziet ar apstiprinājumu un pēc tam redz "Iekšā", galvenās grupas iestatījumos pogas nav. `e2e/grupas-iestatijumi.spec.ts` pārbauda, ka biedrs kanālu sarakstā redz "iestatījumi" un lapā pogu "Iziet no grupas".

**Attēli.**
- 222. attēls. Iziešanas apstiprinājums telefonā (`atteli/222-iziet-no-grupas-390.png`).
- 223. attēls. Iziešanas apstiprinājums datorā (`atteli/223-iziet-no-grupas-1440.png`).
