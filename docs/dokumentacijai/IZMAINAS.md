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
