# Vaibo drošības pārbaudes

Šis fails uzkrāj kļūdu un drošības ciklu rezultātus (`docs/BACKLOG.md` sadaļa K). Katrs cikls pievieno savu nodaļu: ko pārbaudīja, ko atrada, kā izlaboja un kurš tests neļauj kļūdai atgriezties.

## Cikls 3 (08.12., no 00:06)

### Pārbaužu kopsavilkums

| Pārbaude | Rezultāts | Tests, kas to sargā |
| --- | --- | --- |
| Dienas uzdevums Rīgas pusnaktī | Kļūda atrasta un izlabota | `supabase/test.sql` 51 līdz 54 |
| Nākotnes uzdevuma izpilde ar `complete_quest` | Funkcija to nepārbaudīja, izlabots | `supabase/test.sql` 53 |
| Veca uzdevuma izpilde nometa sēriju uz 1 | Kļūda atrasta un izlabota | `supabase/test.sql` 54 |
| CSP un drošības galvenes | Galveņu nebija, pievienotas | `e2e/drosiba.spec.ts` |
| CSP pārkāpumi pārlūkā | 0 pārkāpumu 5 lapās produkcijas būvē, 4 lapās un čatā izstrādes režīmā | `e2e/drosiba.spec.ts` |
| HTML, skripti un `javascript:` saites čata ziņās | Rādās kā teksts, nekas neizpildās | `e2e/drosiba.spec.ts` |
| Ziņa garāka par 2000 zīmēm | Lauks nogriež pie 2000, serveris pārbauda ar zod | `e2e/drosiba.spec.ts` |
| Logs "Šodienas uzdevums" atvērās virs ekrāna | Kļūda atrasta un izlabota | ekrānuzņēmumi 11 un 12 |
| `npm audit` | 0 ievainojamību (arī izstrādes pakotnēs) | nav automātiska |
| Atslēgas repozitorijā un git vēsturē | 0 atradumu, `.env` faili nekad nav commitoti (tikai `.env.example`) | nav automātiska |
| Uzbrukumi ar parasta lietotāja atslēgu un bez konta | 159 mēģinājumi, pirmajā palaišanā 7 caurumi, pēc v9 visi 159 atteikti | `npm run db:attack` |
| Sērijas uzlīmes par veciem uzdevumiem | Caurums atrasts un izlabots | `npm run db:attack`, mēģinājums "past quest" |
| Vaibo+ biedrs nevarēja izvēlēties Vaibo+ vāku | Kļūda atrasta un izlabota | migrācija v9, 8. punkts |
| Poga "Izveidot grupu" nestrādāja | Kļūda atrasta un izlabota | `e2e/drosiba.spec.ts`, solis "jauna grupa" |
| Callback ar svešu `redirect` | `/auth/callback` neņem `next` parametru, `devLogin` pieņem tikai lokālu ceļu | `e2e/ienakt.spec.ts` |

### Dienas uzdevums mainījās 02:00, nevis pusnaktī
Supabase serveris strādā UTC laikā. Funkcija `current_date` tur atgriež UTC datumu, kas Rīgā mainās 02:00 ziemā un 03:00 vasarā. RLS politika `read_quests` rādīja uzdevumus ar `quest_date <= current_date`, tāpēc no 00:00 līdz 02:00 lietotājs redzēja vakardienas uzdevumu. Kļūdu atrada e2e tests 08.12. 00:03.

Labojums ir migrācijās `20261208000000_v8_riga_day_core.sql` un `20261208000100_v8_riga_day_rls.sql`. Funkcija `vaibo_date(laiks)` pārvērš laiku datumā Europe/Riga joslā, `vaibo_today()` dod šodienas datumu Rīgā. Politika `read_quests` tagad salīdzina ar `vaibo_today()`. Pārbaude Supabase 08.12. 00:12 pēc Rīgas laika: `current_date` bija 2026-12-07, `vaibo_today()` bija 2026-12-08, un lietotājs redzēja 08.12. uzdevumu.

Tajā pašā funkcijā atrastas vēl 2 kļūdas:
- `complete_quest` nepārbaudīja datumu. Nākotnes uzdevumu slēpa tikai lasīšanas politika. Tagad funkcija atsaka uzdevumu ar datumu pēc `vaibo_today()`.
- Ja lietotājs izpildīja vecāku uzdevumu pēc šodienas, sērija kļuva 1 un `last_quest_date` pārvietojās atpakaļ. Tagad sērija paliek, `last_quest_date` ņem lielāko datumu, XP joprojām tiek piešķirts.

### Drošības galvenes
Pirms šī cikla lietotne nesūtīja nevienu drošības galveni. Tagad `lib/security-headers.ts` veido galvenes, un `next.config.ts` tās pievieno katrai lapai:

| Galvene | Vērtība | Ko tā aizliedz |
| --- | --- | --- |
| `Content-Security-Policy` | `default-src 'self'`, `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `frame-src 'none'` | Svešus skriptus, Vaibo ielikšanu svešā lapā, pluginus, `<base>` pārrakstīšanu |
| `connect-src` daļa | `'self'`, Supabase `https` un `wss` | Datu sūtīšanu uz nezināmiem serveriem |
| `img-src` daļa | `'self'`, `data:`, `blob:`, Discord, GitHub, Google un Supabase attēlu adreses | Attēlus no citiem serveriem |
| `form-action` daļa | `'self'`, Supabase, Discord, GitHub, Google, Stripe Checkout | Formu sūtīšanu uz citām adresēm |
| `X-Frame-Options` | `DENY` | Ielikšanu iframe vecākos pārlūkos |
| `X-Content-Type-Options` | `nosniff` | Faila tipa minēšanu |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Pilnas adreses sūtīšanu citām lapām |
| `Permissions-Policy` | kamera, mikrofons, atrašanās vieta un maksājumi izslēgti | Šo pārlūka iespēju izmantošanu |
| `Strict-Transport-Security` | 2 gadi, tikai produkcijā | HTTP savienojumu pēc pirmā apmeklējuma |

`script-src` atļauj `'unsafe-inline'`, jo Next.js App Router ieliek lapā skriptus ar servera datiem. Stingrāka iespēja ir nonce katram pieprasījumam caur `proxy.ts`. Tā ir pierakstīta kā nākamais solis. Jaunām ārējām adresēm (GIPHY attēli punktā 4, spēļu smilškaste punktā 12) saraksti jāpapildina `lib/security-headers.ts`.

### Logs virs ekrāna augšmalas
Lomu gājienā ar 390 un 1440 px platumu logs "Šodienas uzdevums" atvērās virs ekrāna augšmalas, un bija redzama tikai tā apakšējā mala. Iemesls: logs (`components/ui/Sheet.tsx`) izmanto `position: fixed`, bet tas atradās galvenē ar `backdrop-filter`. Šāda galvene kļūst par atskaites bloku, un `fixed` mērās pret galveni, nevis pret ekrānu. Labojums: logs tiek renderēts `document.body` caur React portālu. Tas pats labojums attiecas uz visiem 9 logiem, kas lieto `Sheet` (ziņošana, jauna tēma, jauns pasākums, projekts, balvas un citi).

### RLS uzbrukumi
`scripts/rls-attack.ts` (palaišana `npm run db:attack`) ar servisa atslēgu izveido 2 testa lietotājus: uzbrucēju un upuri. Upurim ir privāta grupa ar kanālu, ziņu, tēmu, komentāru un pasākumu. Pēc tam skripts ienāk kā uzbrucējs ar parasto `anon` atslēgu un mēģina 159 darbības. Pēc katras rakstīšanas skripts ar servisa atslēgu pārbauda, ka datubāzē nekas nav mainījies. Beigās skripts izdzēš visu, ko izveidoja, arī tad, ja kāds solis krita.

| Grupa | Mēģinājumi | Ko mēģina |
| --- | --- | --- |
| read | 27 | Lasīt privātas grupas saturu, citu maksājumus, abonementus, XP, izlozes biļetes, pasūtījumus, ziņojumus, žurnālu |
| write | 45 | Rakstīt cita vārdā, mainīt savu XP, sēriju, `is_global_admin`, `plus_until`, ievietot XP, uzlīmes, dāvanu kodus, maksājumus |
| own-club | 5 | Savā grupā mainīt kolonnas, kuras lietotne nesūta |
| rpc | 18 | Saukt `rpc_*` ar svešiem ID, nepareizu atbildi, nākotnes un pagājušu uzdevumu |
| internal | 15 | Saukt iekšējās funkcijas (`award_xp`, `complete_quest`, `grant_sticker`, `record_payment` u.c.) |
| storage | 10 | Lasīt un augšupielādēt failus Supabase Storage |
| anon | 39 | Tas pats bez konta |

Pirmajā palaišanā 7 mēģinājumi izdevās. Visi 7 ir aizvērti ar migrācijām `20261208000200_v9_column_grants_core.sql` un `20261208000300_v9_column_grants_rls.sql`:

| Nr. | Caurums | Labojums |
| --- | --- | --- |
| 1 | `daily_quests.answer_hash` bija lasāms. Īsas atbildes var atminēt pēc jaucējkoda. | Lasīt drīkst tikai `id, quest_date, title, tip, xp` |
| 2 | `rpc_register` ļāva pieteikties privātas grupas pasākumam, ja zina ID | Funkcija pārbauda `can_read_club` |
| 3 | Jaunai tēmai varēja ielikt `score = 9999` | Ievietot drīkst tikai kolonnas, ko sūta forums |
| 4 | Savai tēmai varēja palielināt `score` | Labot drīkst tikai `title, body, tags, gif_url`. Balsojuma trigeris `update_post_score` strādā ar īpašnieka tiesībām |
| 5 | Grupas administrators varēja nomainīt tēmas `author_id` un uzdoties par citu | Tas pats, `author_id` labot nevar |
| 6 | Grupas izveidotājs varēja ierakstīt `discord_role_id`, un Vaibo to Discord lomu dotu katram jaunam biedram | Grupai drīkst ierakstīt tikai nosaukumu, aprakstu, krāsu, redzamību un intereses |
| 7 | Grupas administrators varēja pārrakstīt `club_members.user_id` un ievilkt grupā cilvēku bez piekrišanas | Biedra rindā drīkst mainīt tikai `role` |

Kopējais iemesls: RLS politika nosaka, kuras rindas lietotājs drīkst mainīt, bet neierobežo kolonnas. Supabase pēc noklusējuma dod lomai `authenticated` tiesības uz visām kolonnām. v9 aizstāj tās ar kolonnu sarakstiem un atņem `TRUNCATE` un `TRIGGER` visām tabulām.

Audits atrada vēl 3 lietas:
- Jauns lietotājs varēja izpildīt pagājušos uzdevumus no vecākā uz jaunāko. Sērija auga par 1 katru reizi, un 30 uzdevumi deva visas 3 sērijas uzlīmes. Tagad `rpc_complete_quest` pieņem tikai šodienas uzdevumu.
- Funkcija `is_plus` nebija izpildāma lietotājam. Tāpēc trigeris `guard_plus_cover` krita arī Vaibo+ biedriem, un viņi nevarēja izvēlēties vākus "oglis" un "plume". v9 dod tiesības, jo `profiles.plus_until` jau ir lasāms visiem.
- Kontroles pārbaude atrada, ka poga "Izveidot grupu" nestrādāja. `lib/actions/clubs.ts` sauca `insert` ar `select`. PostgREST tad pārbauda jauno rindu ar politiku `read_clubs`, un funkcija `can_read_club` tajā pašā vaicājumā vēl neredz jauno grupu. Tagad darbība vispirms ievieto grupu un pēc tam to nolasa pēc `slug`. Kļūda bija jau pirms šī cikla.

Pēc v9 kontroles pārbaude ar parasta lietotāja atslēgu: tēmas izveide, labošana un balsošana strādā (score kļūst 1), grupas izveide, apraksta maiņa un lomas maiņa strādā, šodienas uzdevums ir lasāms, `answer_hash` nav lasāms.

### Nākamie soļi
- CSP ar nonce katram pieprasījumam `script-src` vietā ar `'unsafe-inline'`.
- `Sheet` logam fokusa pārvietošana uz logu un atpakaļ (pieejamība, BACKLOG punkts 20).
- Ātruma ierobežojumi augšupielādei, GIF meklēšanai un draugu pieprasījumiem, kad šīs funkcijas būs (punkti 4, 5, 9).
- `npm run db:attack` papildināt ar katru jaunu tabulu un `rpc_*` funkciju.

## Cikls 4 (08.12., no 00:27): emoji reakcijas

| Pārbaude | Rezultāts |
| --- | --- |
| `npm run db:attack` | 182 mēģinājumi, visi atteikti (pirms v11 4 izdevās) |
| `supabase/test.sql` | testi 55 līdz 71, 0 kļūdu |
| `drosibas-audits` | 0 kritisku, 1 augsts, 1 vidējs, 4 zemi; 5 izlaboti, 1 atstāts ar pamatojumu |

### Atrasts un izlabots
- Augsts. Reakciju varēja pievienot un noņemt bez ierobežojuma, jo ātruma limits skaitīja tikai esošās rindas. Katrs cikls ir 2 Realtime notikumi visiem grupas lietotājiem. Labojums: tabula `emoji_reaction_log` (RLS bez politikām) skaita katru pievienošanu, 30 minūtē.
- Vidējs. CHECK uz `emoji` atļāva jebkuru ne-ASCII tekstu: kirilicu, pilna platuma burtus (`ｆｕｃｋ`), neredzamas zīmes. Tiešs PostgREST pieprasījums apieta servera pārbaudi. Labojums: tabula `emoji_catalog` ar 1811 emoji un ārējā atslēga.
- Zems. BEFORE trigeris izpildījās pirms RLS, un nebiedrs no kļūdas teksta uzzināja, ka privāta ziņa ir dzēsta vai tai ir 20 emoji. Labojums: pārbaudes AFTER trigerī.
- Zems. `/rpc/emoji_reaction_club` ar svešu ID atdeva privātas grupas ID. Labojums: funkcija atgriež grupu tikai tad, ja `can_read_club`.
- Zems. Foruma reakcijas lasīja ar vienu `.or()` filtru, kas pie apmēram 200 atbildēm pārsniegtu URL garumu. Labojums: divi vaicājumi.
- Čata Realtime abonements tagad izmet reakciju notikumus ziņām, kas nav sarakstā, lai saraksts pārlūkā neaug.

### Atstāts
- `emoji_reactions.created_at` paliek lasāms grupas biedriem. Ziņām laiks jau ir redzams, un reakciju secība pēc tā ir vajadzīga.

## Cikls 5 (08.12., no 01:06): GIF

### Kā GIF ir aizsargāti
- Datubāzē glabājas tikai GIPHY ID (5 līdz 40 latīņu burti un cipari). Attēla adresi būvē `lib/gif.ts`, tāpēc čatā nevar ielikt svešu saiti. CSP `img-src` atļauj tikai `https://media.giphy.com`. Visiem GIF attēliem ir `referrerPolicy="no-referrer"`, tāpēc GIPHY neredz, no kuras Vaibo lapas attēls ielādēts.
- `GIPHY_API_KEY` paliek serverī. Pārlūks sauc `/api/gif` (tikai ienākušiem, 40 meklējumi minūtē). Žurnālā nonāk tikai GIPHY ceļš un HTTP statuss, atslēga nē.
- Tabulā `giphy_gifs` raksta tikai serveris ar servisa atslēgu pēc GIPHY pārbaudes: vērtējums `g` vai `pg`, atgrieztais ID sakrīt ar pieprasīto. `messages.gif_id`, `comments.gif_id` un `posts.gif_id` ir ārējās atslēgas uz to, tāpēc R vērtējuma GIF neiekļūst arī ar tiešu PostgREST pieprasījumu.
- `npm run db:attack`: 4 jauni mēģinājumi (ieraksts `giphy_gifs`, tā maiņa, ziņa ar nepārbaudītu GIF, GIF maiņa savai ziņai). 186 no 186 atteikti.

### Atrasts un izlabots (`drosibas-audits`, 0 kritisku, 0 augstu, 1 vidējs, 7 zemi)
- Zems. `vetGif` nepārbaudīja, vai GIPHY atgrieztais ID sakrīt ar pieprasīto. ID `random` derēja pēc parauga un sauca `/v1/gifs/random`. Labojums: ID salīdzināšana.
- Zems. `giphy_gifs.created_at` rādīja, kad GIF pirmo reizi nosūtīts, arī privātā grupā. Labojums: migrācija v12b, lasāmas tikai kolonnas `id`, `title`, `width`, `height`.
- Zems. Vecajā kolonnā `posts.gif_url` varēja ierakstīt jebkuru URL, un tēmas `gif_id` varēja nomainīt pēc ziņojuma. Labojums: v12b noņem abas no rakstīšanas tiesībām.
- Zems. GIF nosaukumā (attēla aprakstā) palika neredzamās zīmes U+200B, U+FEFF, U+2028 un U+061C. Labojums: tās tiek izmestas, vienību tests.

### Atstāts
- Vidējs. Ātruma ierobežojums ir servera atmiņā katrai Vercel instancei. Viens konts ar daudzām instancēm var iztērēt GIPHY atslēgas stundas limitu. Meklējumu kešs (10 minūtes) to mazina. Ja atslēga ir GIPHY "beta" (100 pieprasījumi stundā), pirms publicēšanas jāpieprasa produkcijas atslēga.
- Zems. `vetGif` izpildās pirms biedrības pārbaudes. Nebiedrs var veikt 20 GIPHY pārbaudes minūtē, bet ziņu RLS tāpat atsaka.
- Zems. Pārbaudītu GIF neatkārto pārbaudīt. Ja GIPHY vēlāk nomaina vērtējumu uz R, tas paliek lietojams līdz rindas dzēšanai.

## Cikls 6 (08.12., pārtraukts 01:44, pabeigts vēlāk): ļauni ievaddati un lomu gājiens

Cikls 6 tika pārtraukts 01:44, pirms tas bija pabeigts. Darbu pabeidza nākamā sesija: pārskatīja migrāciju v13, palaida visus testus un uzlika v13 Supabase mākonī.

### Kas tika pārbaudīts
- Ļauni ievaddati ar tiešu PostgREST pieprasījumu, kas apiet servera darbības un zod pārbaudi. Vērtības bija 10 000 zīmju teksts, tikai atstarpes, tikai U+200B, teksts ar U+202E (teksta virziena maiņa), nulles baits, 50 emoji un `<script>`. Tās tika sūtītas segvārdā, profila aprakstā, avatāra adresē, grupas nosaukumā un aprakstā, tēmas virsrakstā, tekstā un birkās, atbildē, pasākumā, projektā un ziņojumā.
- Ātruma limiti ziņojumiem un jaunām grupām.
- Kolonnas, kuras pārlūks varēja ierakstīt, lai gan lietotne tās nesūta.
- Lomu gājiens ar Playwright: viesis, biedrs, kapteinis un globālais administrators, 24 lapas katrai lomai, 390 un 1440 px.

### Atrasts un izlabots
- Teksta laukos datubāze pārbaudīja tikai garumu vai neko. Tiešs pieprasījums varēja ierakstīt tekstu tikai no atstarpēm vai neredzamām zīmēm, vadības simbolus un U+202E, kas apgriež teksta virzienu un ļauj maskēt saites un failu nosaukumus. Labojums: funkcija `vaibo_text_ok` un CHECK katram teksta laukam ar tiem pašiem garumiem, kas ir servera darbībās.
- Segvārdu varēja nomainīt uz HTML, tekstu ar atstarpēm vai U+202E. Segvārds ir adresē `/u/{segvārds}`. Labojums: CHECK `^[a-z0-9_.-]{2,32}$`.
- `profiles.avatar_url` bija ierakstāms no pārlūka, arī `javascript:` un `data:` adreses. Labojums: kolonna noņemta no rakstīšanas tiesībām, un CHECK atļauj tikai `https://` adreses bez atstarpēm un pēdiņām (`vaibo_https_url_ok`).
- Tēmas birkas bija jebkurš teksta masīvs. Labojums: 1 līdz 3 birkas no `lib/forum-tags.ts` saraksta.
- `ships.repo_url` pieņēma jebko pēc `https://github.com/`, arī pēdiņas un `<script>`. Labojums: tikai `https://github.com/{lietotājs}/{repozitorijs}`.
- Pārlūks varēja ierakstīt `reports.created_at`, `status` un `handled_by`, `ships.reviewed_by` un `is_demo`, `comments.created_at`, kā arī pasākumam svešu `created_by`, `is_demo` un citu grupu. Ar vecu `created_at` ziņojumu limits neskaitītu ierakstu. Labojums: kolonnu tiesības tikai tām kolonnām, ko lietotne sūta, un pasākuma politika pieprasa `created_by = auth.uid()`.
- Ziņojumiem un grupām nebija ātruma limita. Labojums: trigeri atļauj 10 ziņojumus stundā un 5 jaunas grupas dienā lietotāja pieprasījumā. Servisa skripti limitu neskar.
- Tiešs `DELETE` savai biedra rindai apgāja `rpc_leave_club` noteikumus. Lietotājs varēja iziet no galvenās grupas, un pēdējais administrators varēja pamest grupu ar biedriem. Labojums: trigeris `guard_member_change`.
- Pārskatot v13, atrasts: jaunais avatāra CHECK apturētu konta izveidi, ja nodrošinātājs atdod `http://` vai citu nederīgu avatāru. Labojums: `handle_new_user` šādu avatāru neieraksta, un konts tiek izveidots bez tā.
- Pārskatot v13, atrasts: regulārajā izteiksmē bija neredzamas zīmes (arī U+2028) tieši failā. Redaktori un rīki tās var sabojāt. Labojums: visas rakstītas kā `\uXXXX`.
- Servera darbības skaitīja garumu UTF-16 vienībās, bet datubāze skaita Unicode zīmes. Grupas nosaukums no 2 emoji izgāja zod pārbaudi un datubāze to atteica ar vispārīgu kļūdu. Tas pats notika ar U+3164 un U+202E. Labojums: `lib/text-input.ts` ar tiem pašiem noteikumiem kā datubāzē, lietots grupās, tēmās, atbildēs, pasākumos, projektos, profilā un ziņojumos. Lietotājs redz latvisku kļūdu.
- Ziņojumu limita kļūda netika parādīta lietotājam. Labojums: `fileReport` rāda datubāzes tekstu kļūdai P0001.
- Lomu gājiens atrada kļūdu lietotnē: globālais administrators privātā grupā redzēja "Saturu redz tikai biedri.", lai gan datubāze (`can_read_club`) viņam saturu atļauj. Labojums: `getClub` (`lib/data/clubs.ts`) ņem vērā `is_global_admin`.
- `npm run db:apply` varēja palaist tikai visus gaidošos failus. Labojums: arguments `--only`, lai paralēlas sesijas migrācijas netiktu uzliktas kopā ar šīm.

### Testi
| Pārbaude | Rezultāts |
| --- | --- |
| `npm run db:test` | 95 testi, jauni 78 līdz 95, 0 kļūdu |
| `npm run db:attack` | 257 mēģinājumi, visi atteikti; jauni 69 ļauno ievaddatu un 2 ātruma limitu mēģinājumi (`scripts/attack/cases-input.ts`) |
| `npm run test:unit` | 25 testi, jauni 4 (`lib/text-input.test.ts`), 0 kļūdu |
| `e2e/lomas.spec.ts` | 5 no 5 testiem izgāja uz tīras kopijas (pēdējais commit, v13 un `getClub` labojums) |
| Mākoņa pārbaude pirms uzlikšanas | transakcijā ar atcelšanu: 0 rindu, kas pārkāpj jaunos CHECK, abi faili izpildās |

Iepriekšējo testu 16, 35, 38, 63 un 64 dati tika papildināti ar birkām un garāku tekstu, jo `x` vairs neatbilst jaunajiem noteikumiem. Testā 38 iepriekšējais `x` būtu atteikts jaunā CHECK dēļ, nevis nezināmā tipa dēļ, tāpēc tagad tas pārbauda tieši tipu.

### Atstāts
- Ziņojumu un grupu limits strādā tikai lietotāja pieprasījumā. Servisa atslēga un SQL konsole limitu neskar apzināti, lai demo skripti strādātu.

## Cikls 7 (08.12., no 01:44): faili un koda bloki

Jauna piekļuve: Supabase Storage spainis `attachments` un tabula `attachments` (migrācijas v14). Pārbaudīts ar `npm run db:attack` (14 jauni mēģinājumi, kopā 273, visi atteikti) un `supabase/test.sql` testiem no 96 līdz 100.

Aģents `drosibas-audits` atrada 0 kritisku, 2 augstus, 4 vidējus un 6 zemus punktus.
- Augsts, izlabots: grupas administrators izdzēsa ziņu ar attēlu, bet autors to varēja atjaunot ar `deleted_at = null`. Kļūda bija jau pirms failiem. Tagad `guard_message_update` to aizliedz (tests 100).
- Augsts, izlabots daļēji: augšupielādes limits bija tikai 20 faili 10 minūtēs. Tagad arī 60 faili un 200 MB diennaktī vienam lietotājam. Nav izlabots: nepievienoti faili un faili no izdzēstām ziņām paliek Storage. Tiem vajag periodisku tīrīšanu ar servisa atslēgu (nākamais solis).
- Vidējs, izlabots: PDF vai ZIP ar nosaukumu `setup.bat` lejupielādējās kā `.bat`. Tagad bināra faila paplašinājums atbilst saturam, un nosaukumā nav teksta virziena zīmju (arī CHECK datubāzē).
- Vidējs, izlabots: augšupielādētājs varēja nepārbaudītu failu (bez `registerAttachment`) izmantot kā failu hostingu. Tagad nepārbaudītu savu failu var lasīt tikai 15 minūtes.
- Vidējs, izlabots: atkārtots `registerAttachment` izsaukums izdzēsa jau reģistrētu failu. Tagad serveris to atsaka un failu nedzēš.
- Vidējs, nav izlabots: izdzēšot ziņu, grupu vai kontu, Storage objekts paliek. Tas jāizdara tai pašai tīrīšanai.
- Zemi, atstāti: parakstīta saite derīga 6 stundas arī pēc izslēgšanas no grupas; ceļā redzams augšupielādētāja ID; EXIF nepārbauda GIF XMP un JPEG APP13; v13 vai v12b atkārtota palaišana noņem `insert(attachment_id)` tiesību (pareizā secība v13, tad v14 strādā).

## Cikls 17 (08.12., no 03:48): profila bilde
- Spainī `avatars` lietotājs neraksta. Bildi pārbauda un ieraksta serveris (`app/api/avatar/route.ts`): `Origin`, līdz 2 MB arī bez `Content-Length`, tips pēc baitiem, bez metadatiem, kvadrāts no 64 līdz 1024 px, 10 bildes 10 minūtēs. Liels izmērs galvenē netiek cauri, tāpēc 2 MB PNG ar 20000 x 20000 pikseļiem pārlūkā neatveras.
- `profiles.avatar_url` maina tikai serveris un `rpc_set_sticker_avatar` ar paša uzlīmi. CHECK pieņem tikai `https` vai `/stickers/<slug>.svg`.
- `drosibas-audits` (0 kritisku, 0 augstu): izlabots, ka JPEG APP13 (IPTC ar pilsētu), komentāri, PNG `tIME` un animācija gāja cauri metadatu pārbaudei (tagad atļauto bloku saraksts, attiecas arī uz čata failiem); publiskas bildes kešs 1 gads saīsināts uz 1 stundu, lai noņemta bilde ātrāk pazūd; ķermeņa lasīšana ar limitu; ātruma ierobežojums uzlīmes avatāram un noņemšanai.
- Atstāts: divas vienlaicīgas saglabāšanas var atstāt vienu nevajadzīgu failu spainī (pašreizējā bilde nekad netiek izdzēsta). Vajag periodisku tīrīšanu, tā pati, kas failiem (cikls 7).
- `db:attack` tests "attacker list bucket 'attachments'" bija nepareizs pēc demo failiem: publisko grupu mapes drīkst redzēt. Tagad tests pārbauda, ka redzamas tikai publiskās un savas grupas mapes un nekad upura privātā grupa.
- `npm run db:attack`: 284 no 284 atteikti.

## Cikls 18 (08.12., no 04:15): Storage tīrīšana, ātruma limiti, atslēgas
Šis cikls izvēlējās punktus, kas nebija darīti visilgāk: Storage tīrīšanu (atstāta 7. un 17. ciklā), ātruma limitus un saišu pārbaudi (atstāti 3. ciklā), `npm audit` un atslēgu meklēšanu (pēdējo reizi 3. ciklā).

### Kas tika pārbaudīts
- `npm audit`: 0 ievainojamību.
- Atslēgu meklēšana visos repozitorija failos un visos 20 git vēstures commit (Stripe `sk_` un `rk_`, `whsec_`, JWT, GitHub `ghp_` un `gho_`, PostgreSQL saites ar paroli): 0 atradumu. Repozitorijā ir tikai `.env.example`.
- Servera pieprasījumi uz ārpusi: visi 5 `fetch` iet uz fiksētām adresēm (Stack Exchange, GIPHY, Discord, Discord webhook, Supabase iestatījumi). Saišu priekšskatījuma funkcijas nav, tāpēc lietotāja saite serverī netiek atvērta (nav SSRF iespējas).
- OAuth callback (`app/auth/callback/route.ts`) parametru `redirect` vai `next` nepieņem. Pēc ienākšanas tas vienmēr ved uz `/sakums`, kļūdas gadījumā uz `/ienakt/kluda`.
- Ātruma limiti: faili 20 desmit minūtēs, 60 un 200 MB diennaktī (Storage politika, datubāzē), GIF meklēšana 40 minūtē, profila bilde 10 desmit minūtēs, ziņas, reakcijas, ziņojumi un grupas ar trigeriem. Bez limita bija `/api/so`.

### Atrasts un izlabots
- Vidējs. Faili no nenosūtītām ziņām, izdzēstām ziņām, grupām un kontiem palika Supabase Storage uz visiem laikiem. Labojums: migrācija v16, `npm run storage:gc` un ikdienas GitHub Action (IZMAINAS.md 10. nodaļa).
- Zems. `/api/so` nebija ātruma limita un taimauta. Viens konts varēja iztērēt Stack Exchange dienas kvotu visai lietotnei. Labojums: 20 meklējumi minūtē lietotājam, 8 sekunžu taimauts.

`drosibas-audits` par tīrīšanu: 0 kritisku, 0 augstu, 3 vidēji, 3 zemi.
- Vidējs, izlabots. Pirmajā versijā skripts dzēsa rindas pēc ID no iepriekš nolasīta saraksta. Ja ziņa ar šo failu tika nosūtīta starp nolasīšanu un dzēšanu, ziņa kļūtu tukša. Tagad dzēš `attachments_gc_delete`: rindu aizslēdz ar `for update`, kā to dara `guard_attachment_link`, un pārbauda vēlreiz.
- Vidējs, izlabots. Ja rindu dzēšana neizdevās, objekti tik un tā tika dzēsti. Tagad objektus dzēš tikai izdzēstajām rindām un objektiem bez rindas.
- Vidējs, izlabots. Izdzēstas ziņas fails tika dzēsts pēc 30 dienām arī tad, ja ziņojums par to vēl bija atvērts. Tagad tāds fails paliek, līdz ziņojumu izskata.
- Zems, izlabots. `search_path` beidzas ar `pg_temp`.
- Zems, izlabots daļēji. Darbībā `actions/checkout` ir `persist-credentials: false`. Darbības nav piesaistītas SHA, tāpat kā `backup.yml`.
- Zems, atstāts. Tēmas un atbildes tiek dzēstas pilnībā. Ja autors izdzēš tēmu ar failu, par kuru ir ziņojums, tīrīšana failu izdzēš pēc 24 stundām. Vajag mīksto dzēšanu tēmām un atbildēm, kā ziņām.

### Testi
| Pārbaude | Rezultāts |
| --- | --- |
| `npm run db:test` | 104 testi, jauni 103 un 104, 0 kļūdu |
| `npm run db:attack` | 291 mēģinājums, visi atteikti, jauni 7 (tīrīšanas funkcijas lietotājam un viesim) |
| `npm run test:unit` | 46 testi, jauni 5 (`lib/storage/gc-plan.test.ts`), 0 kļūdu |
| Supabase | 2 objekti bez atsauces atrasti ar vecumu 0 un neatrasti ar 24 h; `--apply` 0 rindu un 0 objektu |

### Atstāts
- Dāvanu koda pārbaudei (`rpc_redeem_gift`) nav ātruma limita. Kodu ir 2^40, ar 100 pieprasījumiem sekundē visu pārbaude prasa apmēram 350 gadus.
- Ātruma ierobežotāji `/api/so`, `/api/gif` un `/api/avatar` ir katras Vercel instances atmiņā. Galvenie limiti (faili, ziņas, reakcijas) ir datubāzē.
- Smilškastes pārbaude un skolotāja lomas gājiens: spēļu un klases lomas vēl nav.

## Cikls 20: grupu joslas secība (BACKLOG punkts 8)
- Jauna tabula `rail_layouts` (migrācijas v17 un v17b). RLS: lietotājs lasa tikai savu rindu. Tiešas rakstīšanas tiesību nav, rakstīšana tikai caur `rpc_save_rail_layout`, kas ņem `auth.uid()`.
- Forma pārbaudīta divreiz: pārlūka un servera pusē ar zod (`lib/rail/layout.ts`), datubāzē ar CHECK `vaibo_rail_layout_ok`. Izmērs līdz 16 384 baitiem, tāpēc viena rinda nevar augt.
- Mapes nosaukums ir lietotāja teksts. Tas nonāk tikai React tekstā, `title`, `aria-label` un `option`, HTML netiek ievietots. Bidi un neredzamās zīmes atsaka `safeText` un datubāze.
- Saglabāšana apvienota ar 400 ms aizturi, tāpēc 10 ātri Alt un bultiņas spiedieni ir viens pieprasījums. Atsevišķs ātruma limits nav vajadzīgs: katrs pieprasījums pārraksta vienu rindu.

### Testi
| Pārbaude | Rezultāts |
| --- | --- |
| `npm run db:test` | testi 105 līdz 109 jauni, 0 kļūdu |
| `npm run db:attack` | 301 mēģinājums, visi atteikti, jauni 10 (`scripts/attack/cases-rail.ts`) |
| `npm run test:unit` | 64 testi, jauni 13 (`lib/rail/layout.test.ts`) |
| `drosibas-audits` | 0 kritisku, 0 augstu, 0 vidēju, 6 zemi, visi izlaboti |

### Atstāts
- `vaibo_rail_layout_ok` var izsaukt jebkurš lietotājs. Tā datus nelasa un ir vajadzīga CHECK noteikumam.

## Cikls 21 (08.12., no 05:18): mīkstā dzēšana, moderēšana un lomu gājiens
Šis cikls paņēma punktus, kas bija atstāti visilgāk: lomu gājienu kapteinim un administratoram ar darbībām (solīts 6. ciklā) un mīksto dzēšanu tēmām un atbildēm (atstāta 18. ciklā).

### Atrasts un izlabots
- Zems no 18. cikla. Tēmas un atbildes tika dzēstas pilnībā ar tiešu `DELETE`. Ja autors izdzēsa tēmu, par kuru bija atvērts ziņojums, pierādījums pazuda, un tīrīšana failu izdzēsa pēc 24 stundām. Labojums: migrācija v18. Kolonnas `deleted_at` un `deleted_by`, tiešas `DELETE` tiesības noņemtas, dzēšana tikai caur `rpc_delete_post` un `rpc_delete_comment` (autors, grupas kapteinis, globālais administrators). Izdzēsto neredz biedri un viesi, arī skatos `public_posts` un `public_comments` un `reply_count`. Izdzēstai tēmai nevar pievienot atbildi, balsi vai emoji. Atjaunot nevar. Fails paliek 30 dienas un, kamēr ir atvērts ziņojums, netiek tīrīts.
- Trūkums. Globālais administrators ziņojumu varēja tikai atzīmēt kā atrisinātu, saturu noņemt nevarēja. Labojums: `rpc_moderate_report` ar darbībām `remove` un `dismiss`. `remove` mīksti dzēš ziņu, tēmu vai atbildi un aizver visus atvērtos ziņojumus par to pašu mērķi. `/admin` ir poga "Dzēst ziņu", "Dzēst tēmu" vai "Dzēst atbildi" ar apstiprinājumu.
- Augsts (`drosibas-audits`). Izdzēstas čata ziņas teksts palika rindā. Politika `read_messages` izdzēstās ziņas nefiltrē, jo čatā vajag vietturi, tāpēc teksts bija lasāms ar REST, lapas datos un Realtime notikumā. Tas bija jau pirms šī cikla, bet dzēšana no `/admin` to padarīja svarīgu. `npm run db:attack` pirms labojuma: "BODY VISIBLE". Labojums: migrācija v18b. Dzēšot ziņu, trigeris `guard_message_update` pārnes tekstu, GIF un uzlīmi uz tabulu `moderation_archive` (lasa tikai globālais administrators) un ziņā tos iestata uz null. 0 jau izdzēstas ziņas ar tekstu palika pēc migrācijas. Izdzēstu ziņu nevar labot.
- Kļūda paša labojumā. `comments.deleted_by` ir otrā ārējā atslēga uz `profiles`, un PostgREST iegultais `profiles(...)` kļuva divdomīgs (PGRST201). Forumā atbildes nerādījās apmēram 10 minūtes pēc v18 uzlikšanas. Atrada `e2e/moderesana.spec.ts`. Labojums: `profiles!comments_author_id_fkey`.
- v14 `guard_attachment_link` lasīja `new.sticker_id` tēmām un atbildēm, kurām tāda lauka nav. Faila rindas dzēšana, ja tēma to vēl lietoja, krita. Atrada DB tests 117, v18 funkciju pārraksta.

### Testi
| Pārbaude | Rezultāts |
| --- | --- |
| `npm run db:test` | 121 tests, jauni 110 līdz 121, 0 kļūdu |
| `npm run db:attack` | 340 mēģinājumi, visi atteikti, jauni 39 (`scripts/attack/cases-softdelete.ts`) |
| `e2e/moderesana.spec.ts` | 4 no 4: biedrs dzēš savu tēmu, kapteinis dzēš biedra atbildi, administrators noņem ziņoto tēmu |
| `e2e/lomas.spec.ts` | 5 no 5, jaunas pārbaudes: čata pogas emoji, GIF un fails tikai biedram, "Dzēst tēmu" tikai kapteinim savā grupā un administratoram, profila bildes poga tikai īpašniekam, "Kārtot grupas" tikai ienākušam |
| `npm audit` | 0 ievainojamību |
| Atslēgu meklēšana 2 jaunos commit | 0 atradumu |

### Atstāts
- Vidējs. Parakstīta saite uz failu derīga 6 stundas. Pēc tēmas dzēšanas fails paliek lejupielādējams tam, kas lapu jau atvēra.
- Zems. `handleReport` un kolonnu tiesība `update (status, handled_by)` ļauj globālajam administratoram aizvērt ziņojumu bez `rpc_moderate_report`. To var tikai globālais administrators.
- Zems. `file_report` nepārbauda, vai mērķis eksistē. Autors var ziņot par savu izdzēsto tēmu, un tās fails netiek tīrīts, kamēr ziņojums atvērts. Limits ir 10 ziņojumi stundā.
- Zems. Izdzēstai tēmai administrators `/admin` redz tikai virsrakstu, teksta priekšskatījuma nav.
- `moderation_archive` rindas glabājas, kamēr ziņa ir datubāzē (v18c ārējā atslēga ar `on delete cascade`). Vajag tīrīšanu pēc 90 dienām, ja par ziņu nav atvērta ziņojuma.
- Lomu gājienā viesim `/admin` reizēm parādās React izstrādes kļūda `performance.measure` ar negatīvu laiku. Tā ir tikai `next dev`, tests to ignorē tikai 404 lapām.

## Cikls 22 (08.12., no 06:46): draugi un meklēšana (BACKLOG punkts 9)

### Kas aizsargāts
- `friendships` un `user_blocks` pārlūks nevar rakstīt tieši. Visas izmaiņas iet caur `rpc_friend_request`, `rpc_friend_respond`, `rpc_friend_remove`, `rpc_block_user` un `rpc_unblock_user`.
- Trigeris `guard_friendship` neļauj izveidot draudzību starp bloķētiem lietotājiem arī ar servisa atslēgu. Abu profilu rindas tiek bloķētas, lai divi pretēji pieprasījumi neizveido divas rindas.
- Citu draudzības redz tikai apstiprinātas un tikai tad, ja neviena puse skatītāju nav bloķējusi. Bloķējumus redz tikai bloķētājs. Viesis neredz neko. Abas tabulas nav Realtime publikācijā.
- Meklēšana atgriež tikai `id`, `username` un avatāru. Vaicājums ir līdz 60 zīmēm, `%`, `_`, `\` un `*` ir aizsargāti. Viesis cilvēkus nemeklē.

### Audits (`drosibas-audits`)
0 kritisku, 3 augsti, 1 vidējs, 4 zemi. Augstie un vidējais izlaboti ar migrāciju v19b, divi zemie kodā.

| Smagums | Problēma | Labojums |
| --- | --- | --- |
| Augsts | `vaibo_friendship_visible` bija izsaucama kā `/rest/v1/rpc/...` un atklāja, vai upuris tevi bloķējis. | Funkcija pārcelta uz shēmu `private`, ko PostgREST nerāda (v19b). |
| Augsts | Bloķētais uz "Pievienot draugu" saņēma "Lietotājs nav atrasts", lai gan profils atveras. | Bloķētajam funkcija atbild `pending` un neko neieraksta, kā noraidījumam (v19b, tests 133). |
| Augsts | Limits 20 stundā skaitīja esošās rindas, tāpēc "nosūta, atsauc" cikls to apgāja. | Tabula `friend_request_log` bez lietotāju tiesībām. Limits skaita žurnālu, tam pašam cilvēkam viens pieprasījums 24 stundās (v19b, testi 134 un 135). |
| Vidējs | Iekšējām funkcijām `friend_request(p_me, ...)` tiesības noņemtas tikai `public`. | v19b noņem izpildes tiesības arī `anon` un `authenticated`. |
| Zems | PostgREST `ilike` uztver `*` kā `%`. | `lib/actions/search.ts` aizsargā arī `*`. |
| Zems | `.or()` filtrā ID ievietots tekstā. | `lib/data/friends.ts` pirms tam pārbauda uuid formātu. |

### Pārbaudes
| Pārbaude | Rezultāts |
| --- | --- |
| `npm run db:test` | 136 testi, jauni 122 līdz 136, 0 kļūdu |
| `npm run db:attack` | 360 mēģinājumi, visi atteikti, jauni 20 (`scripts/attack/cases-friends.ts`) |
| `e2e/draugi.spec.ts` | pieprasījums, pieņemšana, bloķēšana, Cmd+K ar diviem lietotājiem |

### Atstāts
- Zems. Bloķētais redz 0 draugu, bet viņa otrs konts redz visus. No tā var nojaust bloku. Risinājums būtu rādīt draugu sarakstu tikai draugiem, to izlems punktā 9b ar privātuma iestatījumiem.
- Zems. Pēc klusā `pending` bloķētais pēc pārlādes atkal redz "Pievienot draugu". Tas izskatās kā noraidījums.

## Cikls 24 (08.12., no 07:30 līdz 07:39)
Šis bija kļūdu un drošības cikls, bet līdz būves beigām bija 9 minūtes. Lomu gājiens un `e2e` testi (7 minūtes) tajās neietilpa. Tāpēc tika izdarītas tikai ātrās pārbaudes, kas kodu nemaina.

| Pārbaude | Rezultāts |
| --- | --- |
| `npm audit` (visas un tikai produkcijas atkarības) | 0 ievainojamību |
| Atslēgu meklēšana visā git vēsturē (`sk_`, `rk_`, `whsec_`, JWT, Postgres adreses ar paroli) | 0 atradumu |
| `.env*` faili repozitorijā | tikai `.env.example` |
| Drošības galvenes `lib/security-headers.ts` | `frame-ancestors 'none'`, `object-src 'none'`, `base-uri 'self'`, `nosniff`, `X-Frame-Options: DENY`, HSTS produkcijā |

### Atstāts
- Smilškaste un skolotāja loma joprojām netika pārbaudītas, jo šo funkciju vēl nav.
- Lomu gājiens privātajām ziņām (punkts 9a) jādara nākamajā K ciklā pēc tam, kad 9a būs uzbūvēts.

## Vakara būve 08.12., cikls 1 (no 18:01): projektu limits (BACKLOG punkts 23)
Jauna datubāzes piekļuve: trigeris `ships_guard_insert`, unikāls indekss `ships_user_repo_unique` un `rpc_ships_left_today` (migrācijas v20 un v20b). Aģents `drosibas-audits` pārbaudīja 5 ceļus, kā apiet limitu: `is_demo`, `created_at`, atjaunināšanu, vienlaicīgus pieprasījumus un rpc. Neviens neiet cauri.

| Smagums | Atradums | Stāvoklis |
| --- | --- | --- |
| Vidējs | BEFORE trigeris izpildās pirms RLS. Ar svešu `user_id` kļūdas kods atklāja, vai cits cilvēks šodien iesniedzis 3 projektus. | Izlabots v20b: svešs `user_id` uzreiz 42501. Tests 141. |
| Zems | Nebija testa 4 rindām vienā vaicājumā. | Tests 141: P0001 un 0 rindu. |
| Zems | `search_path` bez `pg_temp`. | Izlabots v20b. |
| Zems | `vaibo_ship_daily_limit` bija izsaucama viesim. | Izlabots v20b. `vaibo_repo_key` paliek, jo tā ir tīra funkcija bez datiem. |
| Zems | Tiešs PostgREST 23505 atgriež `details` ar paša lietotāja ID un adresi. | Atstāts: tie ir paša dati, servera darbība rāda tikai fiksētu tekstu. |

| Pārbaude | Rezultāts |
| --- | --- |
| `npm run db:test` | testi 137 līdz 141, 0 kļūdu |
| `npm run db:attack` | 367 mēģinājumi, visi atteikti, jauni 7 (`scripts/attack/cases-ships.ts`) |
| `e2e/projekti.spec.ts` | 2 projekti pēc kārtas, dublikāts, limits |

## Vakara būve 08.12., cikls 2: Vaibiņa uzlīmes (migrācija v21)
Aģents `drosibas-audits` pārbaudīja migrāciju v21, jauno projektu vaicājumu, kļūdu lapas un ikonu. Atradumi: 0 kritisku, 0 augstu, 0 vidēju, 2 zemi.

| Smagums | Atradums | Kas izdarīts |
| --- | --- | --- |
| Zems | Kļūdu lapa pārlūka konsolē rakstīja visu kļūdas objektu, ja tam nebija `digest`. | Izlabots: konsolē nonāk tikai `digest` vai kļūdas nosaukums. |
| Zems | Aizpildīšana esošajiem lietotājiem notiek vienā transakcijā ar slēdzeni katram lietotājam. | Atstāts: Supabase tā aizņēma mirkli (42 lietotāji). Ar tūkstošiem lietotāju aizpildīšanu jāizceļ atsevišķā skriptā. |
| Piezīme | `/icon.svg` deva divi faili: `public/icon.svg` un `app/icon.svg`. | Izlabots: `public/icon.svg` noņemts. |

| Pārbaude | Rezultāts |
| --- | --- |
| `npm run db:test` | testi 142 līdz 147, 0 kļūdu |
| `npm run db:attack` | 369 mēģinājumi, visi atteikti, jauni 2 (`scripts/attack/cases-rpc.ts`) |
| `app/icon.svg` | nav `script`, `href`, `foreignObject` un `on*` atribūtu |

## Vakara būve 08.12., cikls 3: klase, uzdevumi un Classroom (migrācijas v22 un v22b)
Aģents `drosibas-audits` pārbaudīja migrāciju v22, Classroom moduli, atgriešanās ceļu un jaunās darbības. Atradumi: 0 kritisku, 1 augsts, 3 vidēji, 4 zemi.

| Smagums | Atradums | Kas izdarīts |
| --- | --- | --- |
| Augsts | Iesnieguma teksts un skolotāja komentārs ir privāta saruna starp skolotāju un nepilngadīgo bez "Ziņot" un bez bloķēšanas pārbaudes. Klasi var izveidot jebkurš. | Izlabots ar v22b: iesniegumam ir "Ziņot" (abām pusēm), vērtējumu bloķētam skolēnam ierakstīt nevar. |
| Vidējs | Ja v22 tiesību fails nebūtu uzlikts, iekšējās funkcijas ar lietotāja ID būtu izsaucamas no pārlūka. | Izlabots ar v22b: tiesības atņemtas jau pamata failā. |
| Vidējs | Google piekļuves tokeni datubāzē glabājas atklātā tekstā (tabula tikai servisa atslēgai). | Atstāts: šifrēšana ar Supabase Vault vai atsevišķu atslēgu ir nākamajam K ciklam. Tabulā šobrīd ir 0 rindu. |
| Vidējs | Sinhronizācija lietoja piesaistītāja Google piekļuvi arī pēc tam, kad cilvēks vairs nav skolotājs. Nebija pogas "Atsaistīt". | Izlabots: `syncClub` pārbauda, ka piesaistītājs joprojām ir klases skolotājs. Poga "Atsaistīt" dzēš piesaisti un tokenus un atsauc Google piekļuvi. |
| Zems | Atgriešanās ceļš saglabā Google tokenu, ja kontam ir jebkura Google identitāte. | Atstāts: Classroom piesaistes ceļu sāk tikai klases skolotāja poga, un PKCE neļauj iesmērēt svešu kodu. |
| Zems | `rpc_create_assignment` bez ātruma limita. | Izlabots ar v22b: 30 uzdevumi stundā. |
| Zems | Kursu saraksta un sinhronizācijas limits ir servera atmiņā. | Atstāts: Google pats ierobežo pieprasījumus, un darbības ir tikai skolotājiem. |
| Zems | GitHub Action darbības piespraustas pēc taga, `npm ci` palaiž instalēšanas skriptus. | Atstāts: tāpat kā `backup.yml` un `storage-gc.yml`. Visas trīs jāpiesprauž pēc SHA vienā K ciklā. |

## Nakts 3 (13.12.), cikls 1: noformējums ziņās (BACKLOG punkts 24)
- Jauns lietotāja satura attēlojums: `lib/code/inline.ts` (kods rindā, treknraksts, saites, @pieminēšana) un `components/code/RichText.tsx`. Teksts iet caur React mezgliem, HTML netiek ievietots.
- `drosibas-audits`: 0 kritisku, 0 augstu, 1 vidējs, 4 zemi.
- Izlabots vidējais: parsētājs pēc katra mezgla skatīja tekstu no jauna, neaizvērts `**` to padarīja kubisku (20 000 zīmes 22 s, foruma tēmas 5000 zīmes 204 ms servera renderēšanā). Tagad katra noteikuma nākamā atbilstība tiek glabāta, treknraksts ir līdz 300 zīmēm. Tests: 20 000 zīmes zem 300 ms.
- Izlaboti 2 zemie: saite ar `\p{Cf}` zīmēm (arī U+202E) paliek teksts, ne-ASCII resursdators rāda punycode. Pieminēšana bez karoga `i`, lai `ſ` un Kelvina K neder.
- Atstāts: brīdinājums pirms ārējas saites. BACKLOG 9a to prasa privātajās ziņām, tas jāieliek kopā ar 9a (`RichText` parametrs vai starplapa). Saite zaudē `)` beigās, tā nav drošības kļūda.

## Nakts 3 (13.12.), cikls 2: profila kartīte (BACKLOG punkts 25, migrācija v23)
- Jauns maršruts `GET /api/profils` un `lib/data/profile-card.ts`. Tikai ienākušiem, `zod` parametri, visi vaicājumi ar lietotāja sesiju, tāpēc RLS paliek robeža. Svešas privātas grupas `klubs` dod tādu pašu atbildi kā neesoša grupa, nosaukums un loma neparādās.
- Migrācija v23: `rpc_xp_total(uuid)`, `security definer`, `search_path = public, pg_temp`, `require_uid()`, izpilde tikai `authenticated`. Atklāj tikai nopelnīto XP summu, ko līmenis jau rāda. `xp_total` paliek `service_role`. Tests 171.
- `drosibas-audits`: 0 kritisku, 0 augstu, 2 vidēji, 3 zemi.
- Izlaboti abi vidējie: kartītē un logā ir "Ziņot" (`ReportButton`, `profile`), maršrutam ir ātruma limits 60 pieprasījumi minūtē lietotājam.
- Atstāts zems: ja profila īpašnieks ir bloķējis skatītāju, kartīte rāda aprakstu, vāku un projektus, tāpat kā `/u/[segvārds]`. Draugu skaits 0 netieši atklāj bloķēšanu. Vajag rpc ar bloķēšanas pārbaudi abos virzienos, kopā ar 9b privātuma iestatījumiem.
- Atstāts zems: `getFriendsOf` nolasa visas draudzības bez limita. Ar limitu 60 minūtē tas nav bīstami, labot kopā ar draugu lapošanu.
- Atrasts zems, jau iepriekš: `read_profiles using (true)` bez kolonnu tiesībām ļauj ienākušam lasīt `discord_id`, `is_minor` un `last_quest_date`. Ar `discord_id` svešinieks var atrast nepilngadīgo Discord. Nākamajā K ciklā: `revoke select on profiles`, `grant select (...)` publiskajām kolonnām, pārbaudīt visus `select` uz `profiles` kodā.

## Nakts 3 (13.12.), cikls 3: kļūdu un drošības cikls (migrācijas v24 un v24b)
Šajā ciklā aizvērti trīs iepriekšējos ciklos atstātie atradumi: profila privātās kolonnas, Google tokeni atklātā tekstā un GitHub Actions bez piespraustām versijām.

### Atrasts un izlabots
| Smagums | Atradums | Kas izdarīts |
| --- | --- | --- |
| Vidējs (bija zems) | `read_profiles using (true)` bez kolonnu tiesībām. Jebkurš ienācis lietotājs varēja nolasīt cita `discord_id`, `is_minor`, `last_quest_date`, `onboarded_at`, `theme`, `interests`. Ar `discord_id` svešinieks atrod nepilngadīgā Discord kontu. | v24: `revoke select, insert, delete` uz `profiles`, `grant select` tikai publiskajām kolonnām. Savu pilno rindu dod `rpc_me()` (`security definer`, tikai `auth.uid()`). v24b: arī `interests` privāta. `getMe` un `landingPath` lieto `rpc_me`. |
| Vidējs | Google Classroom tokeni `classroom_tokens` atklātā tekstā. | `lib/classroom/seal.ts`: AES-256-GCM, nejaušs 12 baitu IV, 16 baitu tags, AAD ir lauks un lietotāja ID. Atslēga `CLASSROOM_TOKEN_KEY` (32 baiti), bez tās piesaiste neizdodas. Tabulā bija 0 rindu, tāpēc pāršifrēšana nebija vajadzīga. |
| Zems | GitHub Actions piespraustas pēc taga `v4`. | Visas 5 darbības 3 failos piespraustas pēc SHA ar versiju komentārā. `npm ci` instalēšanas skripti jau ir ierobežoti ar `npm install-scripts approve`. |

### Audits (`drosibas-audits`)
0 kritisku, 0 augstu, 3 vidēji, 7 zemi.
- Izlabots vidējs: atsaukšana nolasa arī v22 atklātā teksta vērtību, tāpēc Google piekļuve tiek atsaukta arī vecai rindai.
- Izlabots vidējs: atslēgas maiņa. `CLASSROOM_TOKEN_KEY_OLD` der atvēršanai, katra atjaunošana (reizi stundā) rindu pāršifrē ar jauno atslēgu.
- Izlabots vidējs: `interests` no publiskajām kolonnām izņemta (v24b).
- Izlaboti zemi: access un refresh vērtības nevar samainīt vietām (AAD `access:` un `refresh:`), neatšifrējams `refresh_token` tiek ierakstīts žurnālā, `landingPath` vairs neņem lietotāja ID, versiju komentāros pilnā versija.
- Atstāts zems: `plus_until` rāda precīzu abonementa beigu datumu. Saskarnei vajag tikai jā vai nē, labot kopā ar 9b privātumu.
- Atstāts zems: bez atslēgas skolotājs redz tekstu "Google nedeva piekļuvi. Pamēģini vēlreiz un apstiprini visas atļaujas.", lai gan vaina ir servera iestatījumos. Iemesls ir servera žurnālā. Jālabo ar karogu `flags.classroom`, kas prasa atslēgu.
- Atstāts zems: tukšs neizsekots fails `docs/.Rhistory` ir Adriana R sesijas fails, to neaiztiku.

### Testi
- `supabase/test.sql` tests 172: 6 privātās kolonnas un `select *` dod 42501, publiskās kolonnas un sava apraksta labošana strādā, `rpc_me` dod 1 rindu, viesim 42501, INSERT un DELETE 42501.
- `npm run db:attack`: 407 mēģinājumi (bija 399), jauni 8: 6 privātās kolonnas, `select *` un `rpc_me` tikai sava rinda.
- `lib/classroom/seal.test.ts`: 11 vienībtesti (cits lietotājs, cita atslēga, mainīts baits, samainīti lauki, atklāts teksts, vecā atslēga, atslēgas garums).
- `npm audit` 0, atslēgas git vēsturē 0, repozitorijā tikai `.env.example`.

## Nakts 3 (13.12.), cikls 4: ziņas izvēlne (migrācijas v25 līdz v25d)

### Noteikumi datubāzē
- Pārsūtīšana (`check_message_forward`): oriģināls nav izdzēsts, autors to drīkst lasīt, privātas grupas ziņa paliek tajā pašā grupā, pārsūtītai ziņai nav sava satura. Pārsūtīta ziņa saturu nekopē, lasītājs redz oriģinālu caur RLS. Izdzēsts oriģināls pazūd arī no pārsūtījumiem.
- `channel_pins`: lasa kanāla lasītāji, piesprauž un atsprauž tikai `is_club_admin`, līdz 50 kanālā, `pinned_by` nosaka serveris. Izdzēsta ziņa tiek atsprausta automātiski.
- `saved_items`: lasīt un dzēst var tikai savas rindas, saglabāt var tikai to, ko drīkst lasīt (`can_read_message`, `can_read_post`, `can_read_comment`), līdz 500.
- Svešas ziņas tekstu nevar pārrakstīt arī grupas administrators, tikai dzēst.

### Atrasts un izlabots šajā ciklā
- Augsts (jau iepriekš): grupas administrators ar tiešu `update` varēja pārrakstīt svešas čata ziņas tekstu (politika `edit_message` un grants `update (body)`). Tagad trigeris `guard_message_forward_update` atļauj teksta maiņu tikai autoram.
- Augsts (jau iepriekš, `drosibas-audits`): tas pats ar foruma tēmām (`edit_post` un `update (title, body, tags)`). v25d atņem tiešo `update` uz `posts`, labošana iet tikai caur `rpc_edit_forum_item`.
- Vidējs (jau iepriekš): `moderation_archive.deleted_by` Supabase bija tukšs, jo trigeris lasīja tikai `request.jwt.claim.sub`, bet PostgREST liek `request.jwt.claims`. v25b lieto `vaibo_jwt_sub()`.
- Atrasts ar `db:attack`: v25 trigeris lasīja `request.jwt.claim.sub`, tāpēc Supabase pārbaude "tikai autors" nestrādāja (tests 420 krita). Izlabots ar `vaibo_jwt_sub()`.
- Atrasts ar e2e: trigerim nebija `security definer`, un `authenticated` nevar izsaukt `vaibo_jwt_sub()`, tāpēc katrs ziņas labojums Supabase krita ar 42501 (v25c). Lokālie testi to neredzēja, jo testu vidē lomām ir execute uz visām funkcijām.
- Vidējs (`drosibas-audits`): autors varēja pārlabot jau pārsūtītu ziņu aizskarošā. Tagad katrs labojums saglabā iepriekšējo tekstu `moderation_archive`, un pārsūtījumā redzams "(labots)".
- Vidējs (`drosibas-audits`): "Ziņot" uz pārsūtītas ziņas ziņoja par tukšu čaulu. Tagad ziņojums attiecas uz oriģinālu.
- Vidējs (`drosibas-audits`): labošanai nebija ātruma limita. Tagad vienu ierakstu labo ne biežāk kā reizi 5 sekundēs.
- Zems (`drosibas-audits`): izslēgts grupas biedrs varēja labot savas tēmas. `rpc_edit_forum_item` tagad prasa dalību grupā.

### Atstāts
- Zems: trigeru kļūdu teksti pirms RLS ļauj uzzināt, vai ziņa ar zināmu UUID ir privātā grupā vai citā kanālā. Vajag zināt UUID, saturu tas neatklāj.
- Zems: saglabāšanai un piespraušanai nav minūtes limita, tikai kopskaits (500 un 50).

### Testi
- `supabase/test.sql` testi 173 līdz 177 (saglabātās, piespraušana, pārsūtīšana, ziņas labošana, foruma labošana), tests 120 papildināts ar labojuma arhīvu. Kopā 177 testi, 0 kļūdu.
- `npm run db:attack`: 421 mēģinājums (bija 407), visi 421 izturēti. Jauni 14 failā `scripts/attack/cases-menu.ts`.

## Nakts 3 (13.12.), cikls 5: failu skatītājs (punkts 27)

### Kas pārbaudīts
- Markdown fails tiek parādīts ar `react-markdown` bez `rehype-raw`. HTML no faila ir redzams kā teksts, `<script>` un `<img onerror>` lapā nenonāk. Saites drīkst būt tikai `https` un `mailto`, `javascript:` un `data:` kļūst par tekstu. Attēli no svešiem serveriem netiek ielādēti.
- HTML fails tiek rādīts kā izcelts kods. `highlight.js` aizvieto visas HTML rakstzīmes, `dangerouslySetInnerHTML` saņem tikai tā `<span class="hljs-*">`.
- PDF zīmē `pdfjs-dist` 6.5.438 Web Worker iekšā. CVE-2024-4367 izlabota 4.2.67 versijā, 6.x kodā nav `new Function` fontiem. PDF skripti un XFA formas netiek izpildīti.
- CSP: jauns tikai `media-src 'self'` un Supabase. `frame-src` un `object-src` paliek `'none'`, tāpēc PDF nerāda pārlūka spraudnis.
- Jaunie tipi (MP4, WebM, MP3, OGG, WAV) ir atļauti trīs vietās: `sniffMime` pēc baitiem, tabulas `attachments` CHECK un Storage spaiņa saraksts (migrācija v26). HTML un SVG nav atļauti nevienā.

### Atrasts un izlabots šajā ciklā
- Augsts (`drosibas-audits`): video un audio failus pārlūks nepārkodē, tāpēc tajos varēja palikt telefona ierakstītās koordinātas (`©xyz`, `loci`, Apple `com.apple.quicktime.location`, XMP `exif:GPS`). `lib/files/media-meta.ts` `hasLocationData` tos atrod, un serveris šādu failu atsaka. MP4 atomus pārbauda tikai `moov`, `udta`, `trak`, `meta` un `ilst` iekšā, lai nejauši baiti video datos nedod kļūdainu atteikumu.
- Zems: Markdown koda blokam nebija garuma robežas iekrāsošanai. Tagad virs 200 000 zīmēm tas ir parasts teksts.
- Zems: ļoti gara PDF lapa varēja izveidot milzīgu `canvas`. Tagad viena lapa ir ne lielāka par 16 miljoniem pikseļu.
- Zems: Markdown saites ar `http:` tagad ir teksts.

### Atstāts
- Vidējs (`drosibas-audits`): parakstītā saite ir derīga 6 stundas. Poga "Atvērt jaunā cilnē" to parāda, un ar to failu var atvērt arī bez konta. Tā pati saite jau iepriekš bija attēla `src` lapā, tāpēc skatītājs jaunu noplūdes ceļu neatver. Saīsināt saiti līdz 15 minūtēm nozīmē pārparakstīt saites atvērtā čatā, tas ir atsevišķs darbs nākamajā K ciklā.
- Zems: Supabase Storage atbildē nav `X-Content-Type-Options: nosniff` (pārbaudīts ar `index.html` demo failu: `content-type: text/plain`). Mūsdienu pārlūki `text/plain` neatver kā HTML, un fails ir citā domēnā nekā Vaibo sīkdatnes.

### Testi
- `e2e/failu-skatitajs.spec.ts`: skripts Markdown failā un HTML failā netiek izpildīts (`window.__xss` paliek tukšs, `script` un `img` elementu skatītājā nav).
- `lib/files/preview.test.ts` (bīstamas saites) un `lib/files/inspect.test.ts` (video un audio atpazīšana, koordinātas MP4 un MP3).
- `supabase/test.sql` tests 178: `text/html` un `image/svg+xml` tiek atteikti arī pēc v26.

## Nakts 3 (13.12.), cikls 6 un 7: K cikls (saites, ātruma limits, ļauni ievaddati)

### Kas pārbaudīts
- Ļauni ievaddati jaunajām daļām (punkti 24 līdz 27): HTML, `<script>`, `javascript:` saites, 5000 zīmes, U+202E, nulles platuma zīmes un 200 emoji čatā, pārsūtītā, saglabātā un piespraustā ziņā, faila nosaukumā un profila aprakstā. Viss ir teksts, skripts neizpildās, 390 px platumā nav horizontālas ritjoslas (`e2e/launi-ievaddati.spec.ts`).
- Lomu gājiens ziņas izvēlnei: biedrs neredz "Piespraust visiem", "Labot" un "Dzēst" svešai ziņai un tēmai, viesis neredz grupas čatu un darbību pogas.
- `drosibas-audits` cikla izmaiņām: 0 kritisku, 0 augstu, 1 vidējs, 3 zemi, 1 informatīvs.

### Atrasts un izlabots šajā ciklā
- Vidējs (no cikla 5): parakstītā faila saite bija derīga 6 stundas. Tagad serveris paraksta uz 15 minūtēm, un atvērtā čatā lietotne novecojušu saiti paraksta no jauna ar lietotāja sesiju (`lib/files/signed-url.ts`, `components/files/useFreshUrl.ts`). Izņemts biedrs jaunu saiti vairs nedabū.
- Zems (no cikla 4): saglabāšanai un piespraušanai nebija minūtes limita. Migrācija v27: 30 saglabāšanas un 60 piespraušanas minūtē, žurnāls `menu_action_log` pārlūkam nav pieejams.
- Zems: saglabāšanas trigeris slēdza profilu ar `for update`, kas var nonākt strupceļā ar ārējo atslēgu slēdzenēm. Migrācija v27b lieto `for no key update`.
- Informatīvs: tukšs `docs/.Rhistory` pievienots `.gitignore`.

### Atstāts
- Vidējs: pārlūka Supabase klients pats izvēlas parakstītās saites derīgumu. Grupas biedrs ar savu sesiju var izveidot saiti uz ilgāku laiku un to izplatīt. To pašu biedrs var izdarīt, lejupielādējot failu un nosūtot to tālāk, tāpēc jauns noplūdes ceļš neveidojas. Pilns labojums ir parakstīšana tikai serverī ar Storage politiku bez tiešas parakstīšanas pārlūkam.
- Zems: cilne "Atvērt jaunā cilnē" novecojušai saitei tiek atvērta ar `window.open`, un Storage saņem Vaibo adreses sākumu kā Referer (`strict-origin-when-cross-origin`). Ceļš un ziņas ID netiek nosūtīti.
- Zems: `insert ... on conflict do nothing` saglabātajos ieraksta žurnālā arī dublikātu. Limits kļūst stingrāks, apiet to nevar.

### Testi
- `supabase/test.sql` testi 179 līdz 181, kopā 181 tests, 0 kļūdu.
- `npm run db:attack`: 425 mēģinājumi, visi atteikti (4 jauni).
- `e2e/failu-skatitajs.spec.ts` (15 minūšu saite un pārparakstīšana), `e2e/launi-ievaddati.spec.ts`, `lib/files/signed-url.test.ts`.

## Nakts 3 (13.12.), cikls 7: projekta cilne "Kods" (punkts 28)

### Kas pārbaudīts
- Serveris sūta pieprasījumus tikai uz `api.github.com` un `raw.githubusercontent.com`. Īpašnieks un repozitorijs iziet `parseRepoUrl` un `encodeURIComponent`, `repo_url` jau ir datubāzes CHECK `^https://github.com/`. Ceļam `?fails=` jāiziet `safeRepoPath` un jāsakrīt ar failu kokā.
- Faila saturu `highlight.js` pārvērš HTML ar aizvietotām rakstzīmēm, nezināmai valodai to dara `escapeHtml`. README rāda `MarkdownView` bez `rehype-raw`.
- Gaidošus un noraidītus projektus redz tikai autors. Makets (`GITHUB_MOCK`) produkcijā neieslēdzas. `GITHUB_API_TOKEN` tiek sūtīts tikai uz `api.github.com` un netiek pierakstīts žurnālā.
- `drosibas-audits`: 0 kritisku, 0 augstu, 2 vidēji, 5 zemi.

### Atrasts un izlabots šajā ciklā
- Vidējs: lielam repozitorijam koks ir līdz 7 MB, un Next datu kešs ierakstus virs 2 MB nesaglabā. Tad katrs atvērums prasītu GitHub API 2 reizes. Tagad kešā ir jau apgriezts koks (`unstable_cache`, 10 minūtes), un pārejošas kļūdas kešā nepaliek.
- Vidējs: rindu skaits nebija ierobežots. Tagad rāda ne vairāk kā 5000 rindu, pārējam ir saite uz GitHub.

### Atstāts
- Zems: faila teksts tiek nolasīts pilnībā pirms izmēra pārbaudes, ja fails pēdējās 10 minūtēs izaudzis. GitHub `raw` atbilde ir ierobežota ar repozitorija izmēru, taimauts ir 8 s.
- Zems: koks un faili tiek ielādēti pēc zara nosaukuma, ne commit SHA. 10 minūšu laikā tie var nesakrist, sliktākais gadījums ir "Šāda faila repozitorijā nav".
- Zems: ātruma limits ir katras servera instances atmiņā. Vercel `x-forwarded-for` pārraksta, tāpēc to viltot nevar.
- Zems: koks lapā ir 2 reizes (dators un telefons), līdz 3000 ierakstiem.
- Zems: `GITHUB_API_TOKEN` jābūt fine-grained bez piekļuves repozitorijiem. Kods privātu repozitoriju nerāda arī ar plašāku atslēgu.

### Testi
- `e2e/projekta-kods.spec.ts`: `<script>` un `javascript:` no README ir teksts, ceļš ar `..` tiek atteikts, gaidoša projekta lapa viesim ir 404.
- `lib/github/parse.test.ts`: svešas adreses un bīstami ceļi tiek atteikti.

## Nakts 3 (13.12.), cikls 8: viens galvenais forums (punkts 29)

### Kas pārbaudīts
- Grupas birku tēmai pieliek tikai `rpc_set_post_club_tags`: zvanītājs ir tēmas autors vai globālais administrators un katras birkas grupas biedrs. Tiešs ieraksts `post_club_tags` tiek atteikts.
- Birku veido tikai `rpc_create_club_tag`: šīs grupas administrators vai globālais administrators, ne vairāk kā 3 grupai.
- Pāradresācija ved tikai uz relatīvu adresi `/g/<galvenā>/forums`, svešs domēns nav iespējams. Filtra `grupa` vērtības iet caur `^[a-z0-9-]{2,30}$`, `birka` caur zināmo birku sarakstu, ne vairāk kā 5 katra.
- Forumu moderē tikai globālie administratori: grupas kapteinis svešu tēmu un atbildi galvenajā forumā dzēst nevar (`e2e/moderesana.spec.ts`, DB testi 110, 111, 113).
- `drosibas-audits`: 0 kritisku, 0 augstu, 2 vidēji, 5 zemi.

### Atrasts un izlabots šajā ciklā
- Vidējs: `club_tags` bija lasāma visiem ienākušajiem, arī privātu grupu birkas un `created_by` (grupas veidotājs). Migrācija v28b: birku redz, ja var lasīt grupu vai birkai ir publiska tēma. `created_by` nevienam nav lasāms (kolonnu tiesības). DB tests 190, 3 jauni uzbrukumi.
- Zems: `post_club_tags` rādīja paslēptas tēmas saiti ar privātas grupas birku. Tagad `can_read_post(post_id)`.
- Zems: ja grupas birka netika pielikta, Discord paziņojums netika sūtīts. Paziņojums tagad iet pirms birkas.
- Zems (sekas no pirmā labojuma): ne-biedrs, kas atver privātas grupas veco foruma adresi, redz grupas birku adresē tikai tad, ja tai jau ir publiska tēma. Citādi pāradresācija ved uz galveno forumu bez filtra.

### Atstāts
- Vidējs, lēmums: privāto demo grupu 11 tēmas ir publiskas galvenajā forumā. Prasība saka, ka tēma galvenajā forumā vienmēr ir publiska, un demo lietotāji ir izdomāti. Īsta (ne demo) privātas grupas tēma pārcelšanā tiktu paslēpta, tādu bija 0.
- Zems, lēmums: privātas grupas birku tēmai drīkst pielikt jebkurš grupas biedrs (BACKLOG teksts). Tad birka un grupas krāsa kļūst redzama viesim. Grupas nosaukums jau ir publisks skatā `public_clubs`.
- Zems: birkām nav dzēšanas, pārdēvēšanas un "Ziņot", slug ir unikāls visam Vaibo. Jāpieliek ar punktu 30 (grupas iestatījumi).

### Testi
- `e2e/galvenais-forums.spec.ts`, `lib/forum-filter.test.ts` (ļaunas adreses vērtības), `supabase/test.sql` 181 līdz 191, `scripts/attack/cases-forum.ts` (13 mēģinājumi).

## Nakts 3 (13.12.), cikls 9: kļūdu un drošības cikls (birku dzēšana, Storage dzēšanas pārbaude)

### Kas pārbaudīts
- Storage dzēšanas uzbrukumi tagad pārbauda tabulu `storage.objects` caur pg. Agrāk `cases-files.ts` pēc `remove` mēģināja failu lejupielādēt ar servisa atslēgu, un pārejoša API kļūda izskatījās pēc izdzēsta faila. Tā bija cikla 8 viltus kļūme. Kopīgā funkcija `storageDeleteBlocked` (`scripts/attack/check.ts`) pirms mēģinājuma pārliecinās, ka objekts ir, un pēc mēģinājuma, ka tas joprojām ir. Pievienoti 2 mēģinājumi viesim (pielikums un profila bilde).
- Grupas birkas dzēšana (`rpc_delete_club_tag`, migrācija v29): drīkst tikai šīs grupas administrators vai globālais administrators. Pēdējo grupas birku dzēst nevar, grupas rinda tiek bloķēta pirms skaitīšanas (`for no key update`), tāpēc divas vienlaicīgas dzēšanas nevar izdzēst abas pēdējās. Tiešs `delete from club_tags` pārlūkam tiek atteikts.
- Lomu gājiens birku pārvaldībai 390 un 1440 px: grupas administrators veido un dzēš birkas, parasts biedrs pārvaldību neredz. HTML birkas nosaukumā (`<b>Treknais</b> 😀`) paliek teksts.
- `npm audit` 0, atslēgas git vēsturē 0 (vārds `sk_live` ir tikai aizsardzības tekstos), repozitorijā tikai `.env.example`.
- `drosibas-audits`: 0 kritisku, 0 augstu, 0 vidēju, 3 zemi.

### Atrasts un izlabots šajā ciklā
- Kļūda no cikla 8: telefonā grupas administrators nevarēja izveidot birku, jo forma bija tikai labajā joslā (`hidden lg:block`). Tagad tā pati pārvaldība ir zem plūsmas telefonā.
- Caurums: birku nevarēja izdzēst. Administrators ar 3 birkām nevarēja izveidot jaunu, un nepiedienīgu birkas nosaukumu varēja noņemt tikai ar SQL. Tagad dzēš grupas vai globālais administrators.
- Zems: globālā administratora grupu sarakstam birku pārvaldībā nebija robežas. Tagad ne vairāk kā 50 grupu.

### Atstāts
- Zems: `vaibo_delete_club_tag` un `vaibo_create_club_tag` vispirms pārbauda, vai birka vai grupa eksistē, tikai tad tiesības. Pēc kļūdas teksta var uzzināt, vai privātas grupas UUID eksistē. UUID nav uzminams, tāpēc risks ir mazs.
- Zems: divu vienlaicīgu dzēšanu tests nav, jo psql testā ir viena sesija. Bloķēšanas secība ir pārbaudīta kodā.
- Birkas pārdēvēšana un "Ziņot" birkai paliek punktam 30.

### Testi
- `e2e/birku-parvaldiba.spec.ts`, `supabase/test.sql` 192 un 193, `scripts/attack/cases-forum.ts` (3 jauni mēģinājumi), `cases-files.ts` un `cases-avatars.ts` (dzēšana pēc `storage.objects`, 2 jauni). `npm run db:attack` 423 no 423.
