# Vaibo izskats, kustība un teksti (v3)

Adriana vērtējums 07.12.2026.: patīk sākumlapas B variants (tumšs, milzīgs virsraksts, viena poga, peldošas uzlīmes) un balvu lapa. Maskots putns ir atcelts. Līdzšinējais izskats likās parasts un pēc mākslīgā intelekta. Šis fails to labo.

## Viena galvenā ideja
Klēpjdatora vāks ar uzlīmēm. Sākumlapas pirmais ekrāns ir tumšs vāks, uz kura uzlīmes var pavilkt ar peli vai pirkstu. Profils ir tavs vāks. Viss pārējais ir kluss un vienkāršs, lai uzlīmes izceļas.

## Ko ņemam no atsaucēm
- Code Club: ļoti vienkāršas kartītes, katra vienā plakanā krāsā, liels skaidrs burtveidols, maz teksta.
- Hack Club: uzlīmes, krāsaini virsraksti, caurspīdīga navigācija, lietas kustas, īsti cilvēku projekti ar vārdu un vecumu.
- Discord: lietotnes izkārtojums, caurspīdīgas kartītes, izvēlnes, kas iebrauc no apakšas, simboli un sīkas animācijas.
- Coolors: krāsas, kas sader komplektā. Rīku kartītes ar vienu skaidru attēlu katrā.
Neko nekopējam: ne logotipus, ne ilustrācijas, ne maskotus, ne tekstus.

## Krāsas
Tumšais režīms ir noklusējums. Fons nav melns, tas ir tumši zili violets.
- nakts #15172B (fons), virsma #1F2240, pacelta virsma #2A2E55, teksts #F4F5FB, kluss teksts #A9AFCF
- gaišajā režīmā: fons #FFFFFF, virsma #F2F3F8, teksts #0E1020
- krāsu komplekts kartītēm un grupām: zāle #3FBF7F, ķirsis #FF5A7A, saule #FFCB3D, debess #4D8DF7, plūme #8D72FB (kodā kopš 07.12.: #7B5CFA ar tumšu tekstu deva 4,27:1, zem 4,5:1)
Noteikumi:
- Krāsa ir vesela kartītes virsma ar tumšu tekstu uz tās. Nekādu pāreju (gradient) un spīdumu.
- Lietotnes rāmis (joslas, navigācija) ir kluss. Krāsu ienes grupas krāsa, uzlīmes un kartītes.
- Katrai grupai ir viena krāsa no komplekta. Tā iekrāso grupas ikonu, aktīvo kanālu un pogas grupā.
- Kontrasts vismaz 4,5:1. Pārbaudi katru krāsu ar tekstu, kas uz tās stāv.
- Pirms sāc, pārbaudi komplektu acīm vienā ekrānuzņēmumā. Ja kāda krāsa kliedz, pieklusini to.

## Burti
- Virsraksti: Bricolage Grotesque, 700–800, cieši. Milzīgi sākumlapā, mierīgi lietotnē.
- Teksts un saskarne: Lexend, 400–600.
- Pārbaudi latviešu burtus (ā č ē ģ ī ķ ļ ņ š ū ž) abos. Ja kāds trūkst, nomaini burtveidolu, ne burtu.
- Krāsaini virsraksti: katra virsraksta rinda savā krāsā. Ne viens izcelts vārds.
- Teikuma reģistrs visur. Nekādu lielo burtu etiķešu.

## Formas
- Bez kontūrām ap katru kartīti un bez cietām nobīdītām ēnām. Tās bija iepriekšējā versijā un ir atceltas.
- Stūri: 20 px lielām kartītēm, 12 px pogām, 8 px sīkumiem. Ne visam viens rādiuss.
- Ēnas tikai lietām, kas tiešām peld: uzlīmes, izvēlnes, logi.
- Uzlīmes ir vienīgā vieta ar baltu izgrieztu malu un mīkstu ēnu. Tās ir nedaudz sagrieztas, katra citādi.
- Stikls: augšējā navigācija un peldošie paneļi ir puscaurspīdīgi ar aizmiglotu fonu. Kad lapa ritinās, navigācija saplūst ar saturu zem tās.
- Ikonas: Phosphor (fill). Nekādu emocijzīmju ikonu vietā.

## Kustība
Kustība atbild uz lietotāja darbību. Tā nav dekorācija katrai sadaļai.
- Viens iestudēts brīdis: atverot sākumlapu, uzlīmes "uzkrīt" uz vāka viena pēc otras.
- Uzlīmes: velkamas, ar atsperi, pielīp. Virs tām kursors tās viegli paceļ un pagriež.
- Izvēlnes un logi iebrauc no apakšas ar atsperi, kā Discord.
- Reakcijas un XP: īss lēciens, kad skaitlis mainās. Vietu josla piepildās plūstoši.
- Ritināšana: sānu ritināmas rindas ar pielipšanu (pasākumi, balvu plaukts). Virsraksts, kas iekrāsojas, kad tam brauc pāri. Kartītes, kas sakrājas kaudzē, kad ritina.
- Aizliegts: katras sadaļas izbalēšana un uzslīdēšana, animācija uz katras kartītes, paralakses fons.
- `prefers-reduced-motion`: viss stāv uz vietas, nekas nepazūd.

## Sākumlapa (B variants, papildināts)
1. Vāks: tumšs pilns ekrāns, 3–4 vārdu virsraksts, viena poga "Ienākt", 7–9 velkamas uzlīmes. Stikla navigācija ar 3 saitēm.
2. Šonedēļ: sānu ritināma pasākumu rinda ar īstu vietu skaitītāju no datubāzes.
3. Balvu plaukts: sānu ritināms plaukts. Katra balva ir liels priekšmets ar cenu XP.
4. Par ko runā: 5 svaigākās publiskās foruma tēmas no datubāzes ar atbilžu skaitu.
5. Vaibo+: viena profila kartīte, kas pārslēdzas starp "bez" un "ar".
6. Beigas: viens teikums un poga. Zem tā viena rinda: kas to taisa, kur ir kods, kur rakstīt.
Kājenes ar četrām saišu kolonnām nav. Nav sadaļas "Kāpēc mēs", nav trīs ikonu ar aprakstiem, nav atsauksmju, nav izdomātu skaitļu.

## Pazīmes, pēc kurām atpazīst AI lapu (aizliegtas)
Lielo burtu etiķete virs katra virsraksta. Bultiņa pogas tekstā. Viduspunkti starp vārdiem. Viens izcelts vārds virsrakstā. Vienādas noapaļotas kartītes ar vienādu pelēku ēnu. Violeta pāreja. Numuri 01, 02, 03 lietām, kas nav secība. Trīs kolonnas "ikona, virsraksts, divas rindas". Emocijzīmes kā ikonas. Kājene ar saišu kolonnām un "Visas tiesības aizsargātas". Vispārīgs teksts, ko varētu ielikt jebkurā lapā.

## Teksti
Raksti kā 17 gadus vecs grupas kapteinis savam čomam. Uz "tu".
- Īsi teikumi. Konkrēti lietvārdi un skaitļi. Balva nosaukta vārdā.
- Poga pasaka, kas notiks: "Ienākt", "Iekšā", "Paņemt balvu", "Uzdāvināt". Tā pati darbība visur saucas vienādi.
- Tukšs ekrāns pasaka, ko darīt: "Te vēl klusums. Uzraksti pirmais."
- Kļūda pasaka, kas notika un ko darīt: "Vietu vairs nav. Tu esi 3. rindā."
- Aizliegts: "atklāj", "potenciāls", "revolucionārs", "ceļojums", "pasaule", "aizraujošs", "inovatīvs", "nākotnes prasmes", "kopiena, kas iedvesmo", trīs īpašības vārdi pēc kārtas, domuzīmes teikuma vidū, izsaukuma zīmju virknes.

## Maskots
Vārds: Vaibiņš. Zīmējuma vēl nav. Adriana lēmums 07.12.: lūsis ar austiņām un mazu, bet redzamu hūdiju, noskaņā līdzīgs Monstercat, bez kopēšanas. Skices top 08.12. ārpus nakts būves. Kodā ir komponente `MascotSlot`, kas rāda attēlu no `public/vaibins/`, ja tāds ir, un neko, ja nav. Pats maskotu nezīmē.

## Sākuma uzlīmes
Uzzīmē 12 vienkāršas oriģinālas uzlīmes SVG: zibens, figūriekavas, kafijas krūze, "ship it" lente, blakts, 404, terminālis, sirds ar pikseļiem, raķete no kartona, kaktuss, disketes, austiņas. Plakanas formas, 2–3 krāsas no komplekta, balta izgriezta mala. Tās ir priekšmeti, ne ikonas.

## Labojumi 07.12. vakarā (svarīgāki par visu augstāk)
Adrians apskatīja prototipu. Izkārtojums un sākumlapa ir apstiprināti un paliek. Mainās teksti un nāk klāt funkcijas.

### Teksti v2
- Aizliegts sauklis no diviem īsiem teikumiem ar punktu pēc katra: "Tu uztaisi. Mēs atsūtām.", "Uztaisi. Dabū uzlīmi.", "Tas pats Vaibo. Tikai spīd.", "Nāc iekšā. Uztaisi kaut ko līdz piektdienai." Aizliegts arī pretstats "Tu to, mēs šo".
- Virsraksts ir viens parasts teikums vai lietas nosaukums, kā cilvēks to pateiktu skaļi klasesbiedram. Piemēri: "Par projektu dabū uzlīmi uz sava vāka", "Kas notiek šonedēļ", "Ko var dabūt par XP", "Kā izskatās Vaibo+", "Par ko šobrīd runā".
- Katram virsrakstam uzraksti 5 variantus, izlasi tos skaļi un izvēlies to, kurš visvairāk izklausās pēc sarunas. Ja variants derētu reklāmas plakātam, tas neder.
- Krāsaini virsraksti paliek: divas rindas divās krāsās, bet tas ir viens teikums, pārlauzts dabiskā vietā.

### Vaibo+ lapa
Garš ritināms stāsts ar sadaļu joslu augšā, lielām kartītēm ar dzīvu priekšskatījumu, plānu, salīdzinājuma tabulu, noslēgumu un lipīgu pogu joslu apakšā. Atsauce ir Discord Nitro lapas uzbūve. Zīmējumus, tēlus, nosaukumus un tekstus no turienes neņem.

### Jaunais saturs čatā
GIF, emoji, faili, koda bloki un spēļu kartītes padara čatu dzīvu. GIF un emoji izvēlnes iebrauc no apakšas. Demo čatos tiem jābūt redzamiem pirmajā ekrānā.


### Maskota lēmumi 08.12. 09:37
- Vaibiņš ir variants B: dzeltens lūsis (#FFCB3D), zilas austiņas (#4D8DF7), violets hūdijs (#7B5CFA), rotaļīgs. Baltās uzlīmes malas nav, kadrējums kā variantā A (galva un kapuce).
- Skices ir mapē `docs/maskots/`: `vaibins-b1-pamats.svg` līdz `vaibins-b6-kapuce.svg` (pamats, piemiedz aci, māj ar ķepu, klausās mūziku, pārsteigts, kapuce galvā). Adrians vēl izvēlas, tāpēc `public/vaibins/` paliek tukša un `MascotSlot` neko nerāda.
- Variants C (balts lūsis ar klēpjdatoru) ir atlikts kā Vaibiņa draudzene nākotnē. Varianti A un D paliek arhīvā turpat.
- Nakts būve maskotu nezīmē un šos failus nemaina.
- (08.12. 09:46) Adrians apstiprināja visas 6 noskaņas. Faili ir `public/vaibins/`, pielietošana BACKLOG punktā 33.
