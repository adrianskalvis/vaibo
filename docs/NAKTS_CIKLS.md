# Nakts cikls (v2)

Tu esi viens cikls garā nakts būvē. Skripts `scripts/nakts.sh` tevi palaiž atkal un atkal līdz beigu laikam. Adrians guļ un neatbildēs.

Adrians prototipu apskatīja un teica: izkārtojums ir perfekts, sākumlapa ir laba, daudz nemainīt. Tāpēc: lietotnes izkārtojumu un sākumlapas kompozīciju nepārbūvē. Tu pievieno funkcijas, labo tekstus, meklē kļūdas un caurumus drošībā. Viņa pārējās piezīmes ir `docs/BACKLOG.md` sadaļā A.

## Viens cikls
1. Izlasi `CLAUDE.md`, `docs/DIZAINS.md` (arī pēdējo sadaļu "Labojumi"), `docs/PRODUKTS.md`, `docs/BACKLOG.md` un `docs/PROGRESS.md` sadaļas "Lēmumi" un "Nakts 2".
2. Ja cikla numurs dalās ar 3: tas ir kļūdu un drošības cikls, strādā pēc BACKLOG sadaļas K. Citādi paņem pirmo neatzīmēto punktu. Ja tam vajag atslēgu, kuras nav `.env.local`, uztaisi visu, ko var bez tās, pieraksti `[gaida: kas]` un ņem nākamo.
3. Izdari punktu līdz galam pēc "Gatavs, kad". Neatkarīgas daļas dod subaģentiem paralēli.
4. Pirms commit: `npm run build`, `npm run test:e2e`, `npm run db:test` (ja mainīta datubāze; lokālo Postgres palaiž `npm run db:local`), ekrānuzņēmumi skartajām lapām 390 un 1440 px, `dizaina-qa` uz tiem, labojumi. Jaunus tekstus izlaid caur `tekstu-redaktors`. Jaunu datubāzes vai failu piekļuvi izlaid caur `drosibas-audits`.
5. Dokumentācija katrā ciklā: `docs/dokumentacijai/IZMAINAS.md` papildini ar nodaļu par šo punktu: ko funkcija dara lietotājam, kā tā uzbūvēta (tabulas, funkcijas, maršruti), kuru klienta prasību vai Adriana piezīmi tā izpilda, kādi testi to pārbauda, kuri ekrānuzņēmumi to rāda. Ekrānuzņēmumus liec `docs/dokumentacijai/atteli/` ar numuru un parakstu. Raksti latviski, pilnos teikumos, kā skolas dokumentācijā.
6. Commit un push. `docs/BACKLOG.md`: atzīmē `[x]` un vienā rindā pieraksti, kas izdarīts. `docs/PROGRESS.md` sadaļā "Nakts 2": laiks, punkts, kas mainījās, kas neizdevās, kas Adrianam jāizdara.
7. Ja punkts bija mazs, ņem nākamo. Ja lielais darbs ir pabeigts, beidz. Skripts palaidīs nākamo ciklu ar tīru kontekstu.

## Noteikumi
- Nekad neapstājies ar jautājumu. Lēmumu pieraksti PROGRESS.md un turpini.
- Strādā tikai šajā mapē. Stripe tikai testa režīmā. Atslēgas neizdrukā un neraksti failos ārpus `.env.local`. Žurnālos nerādi paroles un atslēgas pat daļēji.
- Strādājošo nesalauz. Ja testi pēc 20 minūšu labošanas joprojām krīt, atgriezies pie pēdējā commit (`git reset --hard`) un pieraksti punktam `[neizdevās: iemesls]`. Tagu `prototips-v1` nekad nepārvieto.
- Datubāzes izmaiņas tikai kā jaunas migrācijas, ar testu katram noteikumam. Jaunai tabulai un Storage mapei uzreiz RLS.
- Lietotāji ir nepilngadīgi. Privātās ziņas ir tikai starp apstiprinātiem draugiem, pēc BACKLOG punkta 9a noteikumiem. Visam, ko lietotājs augšupielādē vai publicē, ir "Ziņot". GIF ar `rating=pg`. Attēliem noņem EXIF.
- Lietotāju kods un spēles darbojas tikai smilškastē: iframe ar `sandbox="allow-scripts"`, bez `allow-same-origin`, ar CSP, kas aizliedz tīklu.
- Demo datus papildini ar jaunajām lietām (GIF, faili, spēles, uzdevumi, draugi), lai Adrians no rīta redz dzīvu lietotni. Izdomātu skaitļu un atsauksmju publiskajās lapās nav.
- Maskotu nezīmē un failus `public/vaibins/` nemaini. Lieto 6 apstiprinātās noskaņas pēc BACKLOG punkta 33.
- Kustība atbild uz darbību. `prefers-reduced-motion` strādā visur.

## Kad sadaļas A un B ir tukšas: kritikas cikls
1. `npm run screens`. Ar `dizaina-qa` un subaģentu "skeptisks 16 gadus vecs lietotājs" izej visus ekrānus.
2. Skeptiķa jautājumi: vai 5 sekundēs saprotu, ko te dabūšu; kur ir garlaicīgi; kas izskatās pēc šablona; ko gribu pataustīt, bet nevar; kur teksts izklausās pēc reklāmas.
3. Pieraksti 5 konkrētus punktus sadaļā F ar "Gatavs, kad" un sāc pirmo. Punktam jānosauc ekrāns, elements un izmaiņa. Izkārtojumu nepārbūvē.


## Tempa noteikumi (Adrians 13.12. 17:56, svarīgāki par augstāk rakstīto)
- Viens cikls ir ne garāks par 40 minūtēm. Ja punkts neietilpst, saglabā strādājošo daļu ar commit, BACKLOG ieraksti, kas palika, un beidz ciklu.
- Punkts 34 (ātrums) ir pabeigts pēc tā, kas jau izdarīts: atzīmē to `[x]`, atlikušās idejas ieraksti sadaļā F un ej uz punktu 21.
- Kļūdu un drošības cikls ir katrs piektais cikls, ne katrs trešais.
- Pilnu `npm run test:e2e` palaid tikai K ciklā. Parastā ciklā palaid tikai tās e2e datnes, kuras skar izmaiņas, plus `flow.spec.ts`. `npm run build` un `npm run db:test` paliek katrā ciklā.
- `dizaina-qa` un `tekstu-redaktors` palaid vienu reizi cikla beigās un tikai tad, ja mainīts lietotājam redzamais. `drosibas-audits` tikai tad, ja mainīta datubāze, autentifikācija, faili vai smilškaste.
- Ekrānuzņēmumi tikai jaunajām vai mainītajām lapām, 390 un 1440 px.
- Dokumentācija: viena īsa nodaļa `IZMAINAS.md` uz punktu, bez atkārtošanās.
- Paralēlos aģentus lieto neatkarīgām daļām (piemēram testi un UI), bet ne vairāk par 3 reizē.
