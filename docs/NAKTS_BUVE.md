# Vaibo: 6 stundu būve bez uzraudzības

Tu strādā viens apmēram 6 stundas. Adrians nav pie datora un neatbildēs. Kad viņš atgriežas, `npm run dev` rāda lietotni, kuru var izklikšķināt no sākumlapas līdz uzlīmei uz vāka, ar ticamiem demo datiem, un tā neizskatās pēc AI šablona.
Vispirms izlasi: `CLAUDE.md`, `docs/PRODUKTS.md`, `docs/DIZAINS.md`, `supabase/schema.sql`, `supabase/rls.sql`.

## Darba noteikumi
1. Nekad neapstājies ar jautājumu. Ja trūkst atslēgas vai kaut kas nav skaidrs, izvēlies saprātīgāko variantu, ieraksti to `docs/PROGRESS.md` un turpini.
2. Strādā tikai mapē `~/Sites/vaibo`. Neaiztiec citas mapes, citus projektus un sistēmas iestatījumus.
3. `docs/PROGRESS.md` ir tava atmiņa: Izdarīts, Procesā, Nākamais, Lēmumi, Adrianam jāizdara. Atjauno pēc katra posma. Pārlasi pēc katras konteksta saspiešanas.
4. Pēc katra posma: `npm run build` bez kļūdām un commit. Ja `gh auth status` ir kārtībā, izveido privātu repozitoriju `vaibo` un pushē.
5. Sākumā pārkopē `docs/agents/*.md` uz `.claude/agents/`. Neatkarīgus darbus dod subaģentiem paralēli: `db-sargs` datubāzei, `dizaina-qa` pēc katra ekrāna, `tekstu-redaktors` visiem tekstiem, `drosibas-audits` beigās.
6. Stripe tikai testa režīmā. Ja atslēga sākas ar `sk_live_`, to nelieto. Ziņas sūti tikai uz `DISCORD_WEBHOOK_URL`. Publiski neko nepublicē, izņemot Vercel priekšskatījumu.
7. Atslēgas glabā tikai `.env.local`. Neizdrukā tās terminālī un neraksti dokumentos.
8. Katru ekrānu apskati pats: Playwright ekrānuzņēmumi 390 px un 1440 px, tumšais un gaišais. Vērtē kā izvēlīgs dizainers pret `docs/DIZAINS.md` un labo. Ekrānuzņēmumus glabā `docs/screens/`.
9. Laika sadalījums ir orientieris. Ja posms ievelkas par 50%, pabeidz minimumu un ej tālāk. Svarīgāk ir, lai visa plūsma strādā, nekā lai viens ekrāns ir ideāls.

## 0. posms: vide (15 min)
Pārbaudi: `node -v`, `git`, `gh auth status`, `docker info`, `npx supabase projects list`, `npx vercel whoami`, `stripe --version`.
Izvēlies datubāzes režīmu un ieraksti PROGRESS.md:
- A: ir Docker. `npx supabase start`, lokāls Supabase ar Auth, Realtime un Storage.
- B: nav Docker, bet `npx supabase projects list` strādā. Izveido projektu `vaibo` (reģions eu-central-1), ģenerē datubāzes paroli, saglabā `.env.local`, `supabase link`, atslēgas ar `supabase projects api-keys`.
- C: nav ne viena. Uzliec `postgresql@16` ar Homebrew shēmai un testiem. Saskarni būvē ar datu slāni, kam ir divi adapteri: Supabase un lokālais demo. Ieraksti "Adrianam jāizdara": `npx supabase login`.
Izstrādes pieteikšanās: testa lietotāji ar e-pastu un paroli, kurus izveido ar servisa atslēgu. Lapa `/dev-login` strādā tikai, ja `NODE_ENV=development`. Ar to testē Playwright.

## 1. posms: atsauces (30 min)
Ar Playwright nofotografē pilnā garumā 1440 px un 390 px: discord.com, discord.com/nitro, codeclub.org/en, hackclub.com, clubs.hackclub.com, coolors.co. Nofotografē arī navigāciju pēc ritināšanas un vienu atvērtu izvēlni.
Izlasi Discord palīdzības lapas par Onboarding, Server Discovery un Forum Channels.
Uzraksti `docs/REFERENCES.md`: katrai vietnei 8 konkrēti novērojumi (izkārtojums, stikls, kartītes, kustība, teksta garums, kājene) un saraksts "ņemam" un "neņemam". Logotipus, ilustrācijas, maskotus un tekstus nekopē.
Jau zināms no pirmās apskates: Hack Club sākumlapā ir īsti projekti ar autora vārdu, vecumu un valsti, trīs pasākumi ar video un sadaļa par to, ko dod pievienošanās. Discord sadaļām ir īss virsraksts, viens teikums un kustīgs attēls, un lapa beidzas ar vienu lielu teikumu. Coolors rāda 8 rīku kartītes ar vienu teikumu katrā.

## 2. posms: pamats (30 min)
Next.js (App Router, TypeScript, Tailwind, ESLint). `create-next-app` neinstalē mapē ar failiem: izveido `../vaibo-tmp` un pārnes šeit, nepārrakstot esošos failus.
Pakotnes: `@supabase/supabase-js`, `@supabase/ssr`, `stripe`, `zod`, `motion`, `@phosphor-icons/react`, `@playwright/test`.
Tokeni no `docs/DIZAINS.md` kā CSS mainīgie un Tailwind tēma. Burtveidoli ar `next/font`. Tumšais noklusējums, gaišais pārslēdzams.
Pamata komponentes: Button, Card, Sheet (iebrauc no apakšas), Sticker (velkama), SeatMeter, XPChip, Avatar, GlassNav, MascotSlot.

## 3. posms: datubāze (45 min, `db-sargs` paralēli ar 4. posmu)
Esošo shēmu nemaini failos, pievieno migrācijas. Katram jaunam noteikumam tests failā `supabase/test.sql`.
- Grupas: `clubs` paliek tabulas nosaukums, saskarnē "grupa". Pievieno `visibility` (public, private), `invite_code`, `color` (zale, kirsis, saule, debess, plume), `interests text[]`. Tabula `club_join_requests`.
- Kanāli: `channels (club_id, kind: chat | forum, name, position)`. Katrai grupai automātiski #čats un #forums. `posts` saņem `channel_id`.
- Čats: `messages (channel_id, author_id, body, sticker_id, reply_to, created_at, edited_at, deleted_at)`, `message_reactions (message_id, user_id, sticker_id)`. Realtime publikācija. Trigeris: ne vairāk kā 10 ziņas 10 sekundēs vienam lietotājam.
- Redzamība (RLS): saturu lasa, ja grupa ir publiska vai lasītājs ir biedrs vai globālais administrators. Raksta tikai biedrs. Viesis (anon) lasa publisko grupu forumu un pasākumus caur skatu ar drošiem laukiem.
- Uzlīmes: `stickers (slug, name, rarity: parasta | reta | holo, animated, plus_only, image_path)`, `user_stickers (user_id, sticker_id, source, earned_at)`, `profile_stickers (user_id, sticker_id, x, y, rotation, scale, z)`. Uz vāka var likt tikai savu uzlīmi. Funkcija `grant_sticker`.
- Vaibo+: `profiles.plus_until`. Funkcija `is_plus(user)`. Visas vietas, kas skatījās `subscriptions`, tagad sauc `is_plus`. `record_payment` pagarina `plus_until`.
- Dāvanas: `gift_codes (code, months, buyer_id, stripe_payment_id unique, redeemed_by, redeemed_at)`. `rpc_redeem_gift(code)` vienā transakcijā: kods der vienreiz, pagarina `plus_until`.
- Intereses: `profiles.interests text[]`, `profiles.onboarded_at`.
- Ienākšana ar GitHub un Google: `handle_new_user` ņem vārdu no jebkura nodrošinātāja. `discord_id` var būt tukšs.
- Demo: `is_demo boolean` tabulās profiles, clubs, events, posts, comments, messages, ships. Skripts `npm run demo:reset` izdzēš visu demo.
- Privāto ziņu tabulas nav un nebūs.

## 4. posms: lietotnes karkass (60 min)
Izkārtojums kā Discord, noteikumi `docs/PRODUKTS.md` sadaļā "Uzbūve".
- `/g/[slug]/[kanals]`: grupu josla, kanālu josla, saturs, biedru josla. 390 px platumā: apakšējā josla ar 4 vietām, kanāli atveras kā Sheet no apakšas.
- Augšā vienmēr: XP, sērija, šodienas uzdevums.
- Grupas krāsa iekrāso aktīvās vietas.
- Tukšie stāvokļi ar tekstu, kas pasaka, ko darīt.

## 5. posms: funkcijas šādā secībā (120 min)
1. Ienākšana `/ienakt`: trīs lielas pogas Discord, GitHub, Google. Pēc tam 60 sekunžu plūsma no `docs/PRODUKTS.md`: intereses, grupas, pirmā uzlīme uz vāka.
2. #čats ar Realtime, uzlīmēm kā reakcijām, atbildēm. #forums: tēmas, komentāri, balsis, "Ziņot".
3. Pasākumi: saraksts, lapa ar vietu joslu, "Iekšā" caur `rpc_register`, rinda, atteikšanās, biļete "Mani pasākumi".
4. Profils kā vāks: velc, groz, mēro, saglabā. Citi to redz.
5. Dienas uzdevums, XP, balvu lapa `/balvas` (saglabā Adrianam patikušo uzbūvi: virsraksts par to, ka tu uztaisi un tev atsūta, balvas ar XP cenām, izlozes atskaite, nedēļas tops, sēriju balvas).
6. Projekti: iesniegšana ar GitHub saiti, plūsma ar autora vārdu un grupu, apstiprināšana.
7. Vaibo+ `/vaibo-plus`: tavs profils pirms un pēc, ko var pārslēgt. Stripe Checkout testa režīmā. Dāvana: izvēlies 1, 3 vai 12 mēnešus, saņem saiti `/davana/[kods]`.
8. Discord: pievienošana serverim ienākot, lomas piešķiršana grupai, webhook par jaunu pasākumu, tēmu un projektu. Ja atslēgu nav, kods ir gatavs un izslēgts ar karogu.
9. "Atklāt": publiskās grupas un svaigās tēmas, redzams viesim.
10. Administrēšana: ziņojumi, kapteiņi (5 lodziņi), maksājumi, pēdējā rezerves kopija, demo datu dzēšana.
11. Stack Overflow meklēšana kā komanda čata laukā un sānu panelis.

## 6. posms: publiskās lapas (45 min)
Sākumlapa pēc `docs/DIZAINS.md` sadaļas "Sākumlapa". Visi skaitļi un saraksti no datubāzes. Pārbaudi sarakstu "Pazīmes, pēc kurām atpazīst AI lapu" pa vienai.

## 7. posms: demo dati (30 min)
Dati izskatās īsti, bet ir atzīmēti `is_demo`. Vārdi ir izdomāti segvārdi, ne īstu cilvēku vārdi. Vietas: "VTDT, 214. kabinets" vai "tiešsaistē Discord".
- 8 grupas: 5 publiskas (VTDT Web, Python pirmie soļi, Discord botu darbnīca, Game Jam LV, Linux un homelab), 3 privātas (kurss, hakatona komanda, robotikas pulciņš).
- 12 pasākumi nākamajām 6 nedēļām ar dažādu piepildījumu: "Discord bots vienā vakarā", "Python darbnīca: pirmais Telegram bots", "Git no nulles", "24 h web hakatons", "Godot spēļu vakars", "Portfolio apskate". Vienam ir palikušas 2 vietas, viens ir pilns ar rindu.
- 40 lietotāji ar segvārdiem, vākiem un uzlīmēm. 60 foruma tēmas ar īstiem jautājumiem latviski un atbildēm. Čata vēsture katrā grupā. 15 projekti. 8 balvas. Viena aktīva izloze.
- Teksti iet caur `tekstu-redaktors`.

## 8. posms: pārbaude un nodošana (45 min)
- Playwright tests visai plūsmai: viesis, ienākšana, intereses, grupa, ziņa čatā, pieteikšanās pasākumam (skaitītājs mainās), uzdevums, balva, uzlīme uz vāka.
- `supabase/test.sql` visi testi. `drosibas-audits` un `dizaina-qa` pēdējais gājiens, atrastais izlabots.
- Lighthouse sākumlapai: pieejamība vismaz 95.
- Rezerves kopiju GitHub Action ar `pg_dump` (izslēgta, līdz ir atslēgas).
- Ja `vercel whoami` strādā: priekšskatījuma izvietošana. Saite PROGRESS.md.
- `docs/PROGRESS.md` beigās: kas strādā, kas nestrādā, kas ir demo, un īss saraksts "Adrianam jāizdara" ar komandām.
- Atjauno `README.md`: kā palaist 3 komandās.

## Ja paliek laiks
Skaņas izslēgtas pēc noklusējuma. Holo uzlīmes efekts ar kursora leņķi. Grupas ielūguma lapa ar priekšskatījumu. Paziņojumi lietotnē. PWA ikona. Gaišā režīma pulēšana.
