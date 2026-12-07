# Atsauces (1. posms)

Apskatītas 6 vietnes 07.12.2026. ar Playwright (Chromium, 1440 px un 390 px, `deviceScaleFactor` 1). Ekrānuzņēmumi ir mapē `docs/screens/refs/` (git to neredz). Katrai vietnei: pilna lapa (`<vietne>-<platums>.jpg`, augstums līdz 12 000 px), navigācija pēc 800 px ritināšanas (`-nav-scrolled.jpg`) un atvērta mobilā izvēlne (`-390-menu.jpg`). Izmēri ir no `getComputedStyle`, pārējais nomērīts ekrānuzņēmumos ar aci. Logotipus, ilustrācijas, maskotus un tekstus nekopējam. Angļu virsrakstus te neatkārtojam, tikai to garumu vārdos.

## discord.com

1. Izkārtojums: 6 funkciju bloki pa vienam, attēls un teksts mainās pa kreisi un pa labi. Lapa ir 8086 px gara 1440 px platumā un 6971 px 390 px platumā.
2. Stikls: katrs bloks ir puscaurspīdīga zili violeta plātne ar `backdrop-filter: blur(20px)`, iekšā krāsaina medija kartīte. Lapā ir 4 elementi ar aizmiglojumu (10, 20 un 80 px).
3. Kartītes: ārējais rādiuss 120 px, iekšējais 104 px 1440 px platumā. 390 px platumā tie ir 56 un 48 px. Pogas ir 48 līdz 65 px augstas ar 12 px stūri.
4. Kustība: 6 video cilpas rāda lietotni darbībā. Starp blokiem ir viena josla ar 4 darbības vārdiem lieliem burtiem. Ap blokiem peld 3D priekšmeti.
5. Teksta garums: H1 ir 7 vārdi (56 px, 700). Bloku H2 ir 5 līdz 9 vārdi (36 px, 800, lieli burti). Zem katra ir 1 rindkopa, 4 līdz 6 rindas.
6. Kājene: 4 saišu kolonnas, valodas izvēle, 6 sociālo tīklu ikonas, zem tām zīmola vārds pa visu platumu. Pirms kājenes lapa beidzas ar vienu teikumu 48 px (7 vārdi) un vienu pogu.
7. Krāsas: fons rgb(26, 32, 129) ar pāreju uz violetu un sīkām zvaigznēm. Medija kartītēm ir rozā un zaļas pārejas. Teksts balts.
8. Navigācija: 1440 px platumā josla ir 80 px, bez fona, 9 saites un balta "Log in" kapsula. Pēc ritināšanas saišu rinda pazūd, paliek tikai logotips un poga. 390 px platumā josla ir 64 px, fiksēta, pēc ritināšanas kļūst vienkrāsaina #5865F2. Izvēlne ir pilnekrāna, 7 rindas pa 80 px ar atdalītājiem un bultiņām apakšizvēlnēm, balta poga piesprausta apakšā.

Ņemam:
- Lapas beigas ar vienu lielu teikumu un vienu pogu.
- Bloks "attēls plus īss teksts", bet tikai 2 vai 3, ne 6.
- Mobilo izvēlni pa visu ekrānu ar lielām rindām un galveno pogu apakšā, īkšķa sniedzamībā.
- Navigāciju, kas pēc ritināšanas sarūk līdz logotipam un vienai pogai.

Neņemam:
- Lielo burtu virsrakstus visās sadaļās.
- Pārejas fonā un kartītēs. DIZAINS.md tās aizliedz.
- 3D varoņus un peldošus priekšmetus. Vaibo peld tikai uzlīmes.
- 120 px rādiusu. Mums ir 20 px lielām kartītēm.

## discord.com/nitro

1. Izkārtojums: pirmajā ekrānā centrēts H1, rindkopa un poga. Uzreiz zem tā 2 plānu kartītes blakus (katra apmēram 590 px plata). Tālāk 4 bloki, salīdzinājuma tabula, BUJ un beigu teikums. Lapa ir 12 497 px, uzņēmums apgriezts pie 12 000 px.
2. Stikls: Nitro kartītei ir 1 px gaiša mala un tumši violets caurspīdīgs fons. Basic kartīte ir pelēka un plakana. Lapā ir 7 aizmiglojumi (20, 24 un 120 px).
3. Kartītes: plānu kartītēm rādiuss apmēram 48 px. Bloku attēliem 96 px (11 gab.), mazākām lietām 40 un 20 px. Tabulas Nitro kolonnai virsū ir "populārs" birka.
4. Kustība: 6 video. Viens priekšrocību punkts izcelts ar zaļu kapsulu ar mirdzumu. 3D priekšmeti peld malās.
5. Teksta garums: H1 ir 7 vārdi 3 rindās (72 px, 700, slīpraksts, lieli burti). Bloku H2 ir 4 līdz 6 vārdi, zem tiem 1 līdz 2 teikumi. Beigu virsraksts ir 5 vārdi 72 px.
6. Kājene: tā pati, kas discord.com, 4 kolonnas. Pirms tās BUJ ar 4 cilnēm un 7 aizveramiem jautājumiem.
7. Krāsas: augšā violeti rozā pāreja, tālāk tīri melns fons. Ķeksīši Basic kolonnā ir zili, Nitro kolonnā rozā.
8. Navigācija: tā pati 80 px josla. Tabulā ir 23 rindas pa apmēram 120 px, sadalītas 4 grupās ar krāsainu galvenes joslu. 390 px platumā Nitro kartīte ir pirmā, Basic zem tās.

Ņemam:
- Divas kartītes "bez" un "ar". Vaibo+ lapā tā ir viena profila kartīte ar pārslēgu, bet salīdzinājuma doma ir tā pati.
- Priekšrocību sarakstu ar 5 punktiem un ķeksīšiem, viens punkts izcelts.
- Uz telefona maksas variantu rādīt pirmo.
- Salīdzinājuma tabulu ar grupām, bet ne vairāk kā 8 rindas.

Neņemam:
- Slīprakstu un lielos burtus virsrakstos.
- Pārejas tabulas galvenēs un fonā.
- Garu BUJ ar cilnēm. Vaibo+ pietiek ar 3 jautājumiem.
- Mirdzumu ap izcelto punktu. Izcelsim ar plakanu krāsu.

## codeclub.org/en

1. Izkārtojums: pirmajā ekrānā 2 lielas kartītes blakus (zaļa ar tekstu un foto), zem tām 3 skaitļu kartītes. Lapa ir 5851 px 1440 px platumā un 10 660 px 390 px platumā.
2. Stikls: nav neviena `backdrop-filter`. Viss ir plakans un necaurspīdīgs.
3. Kartītes: 15 kartītes ar 24 px rādiusu, mazākām 16 un 8 px. Katra kartīte ir viena plakana krāsa (zaļa, violeta, rozā, zila, dzeltena). Dažām malā ir mazs runas burbuļa izcilnis.
4. Kustība: `document.getAnimations()` rāda 0. Lapa stāv. Vienīgais kustīgais ir video ar atskaņošanas pogu.
5. Teksta garums: H1 ir 4 vārdi (56 px, Lexend 700). H2 ir 2 līdz 5 vārdi (40 px). Ziņu kartīšu virsraksti ir 10 līdz 12 vārdi, tie ir garākie lapā.
6. Kājene: tumša, 4 saišu kolonnas ar 17 saitēm, virs tās jaunumu vēstules josla. 390 px platumā kājene ir 1195 px augsta.
7. Krāsas: balts fons, 5 piesātinātas plakanas krāsas, melns teksts uz visām gaišajām kartītēm. Pogas ir melnas kapsulas ar baltu tekstu.
8. Navigācija: virs galvenes 44 px melna josla ar organizācijas saitēm. Galvene ir 96 px, nav fiksēta, ritinot aiziet. 390 px platumā izvēlne ir pilnekrāna balta, 4 saites 24 px treknrakstā, bez apakšizvēlnēm.

Ņemam:
- Kartīte kā viena plakana krāsa ar tumšu tekstu. Tas ir tieši DIZAINS.md noteikums.
- Lexend tekstam. Code Club to lieto visai lapai, un tas lasās labi arī 14 px.
- Īsus H1 un H2 (2 līdz 5 vārdi).
- Dažādus rādiusus pēc izmēra (24, 16, 8 px). Mums 20, 12, 8 px.

Neņemam:
- Trīs kolonnas "ikona, virsraksts, divas rindas, poga". Tā ir aizliegtā AI pazīme.
- Skaitļu kartītes ar apaļiem skaitļiem. Vaibo skaitļi nāk tikai no datubāzes.
- Kājeni ar 4 kolonnām un jaunumu vēstuli.
- Pilnīgi nekustīgu lapu. Vaibo uzlīmes reaģē uz peli un pirkstu.

## hackclub.com

1. Izkārtojums: pirmais ekrāns ir centrēts virsraksts ar e-pasta lauku, ap to sagrieztas foto kartītes un uzlīmes. Sadaļas atdala viļņota mala. Lapā ir 8 `section`, 8402 px garums 1440 px platumā.
2. Stikls: 1 elements ar `blur(10px)`. 390 px platumā fiksētā josla pēc ritināšanas ir rgba(255, 255, 255, 0.82) ar aizmiglojumu.
3. Kartītes: 57 elementi ar 16 px rādiusu. Projektu kartītē ir attēls 200 px augstumā un 3 rindas teksta: vārds, vecums iekavās, valsts, projekta nosaukums treknrakstā. Pasākumu kartītēm apakšējā labajā stūrī sarkana birka ar beigu datumu.
4. Kustība: projektu rinda pati slīd uz sāniem, blakus ir pauzes poga. Pārējais stāv. Lapā ir 2 aktīvas animācijas.
5. Teksta garums: H1 ir 5 vārdi 2 rindās (90 px serifu burti, svars 400). H2 ir 5 līdz 10 vārdi. Kartīšu teksts ir 1 teikums.
6. Kājene: melna, 2 saišu kolonnas ar 26 saitēm, tālrunis, 5 sociālās ikonas un ilustrācija labajā pusē. Pirms tās viens vārds "gatavs?" un e-pasta lauks.
7. Krāsas: balts un gaiši rozā fons, sarkanas pogas, tumši teksti. Vienā vārdā virsrakstā ir krāsu pāreja, pārējās sadaļās izcelta virsraksta otrā daļa.
8. Navigācija: 1440 px platumā 80 px, bez fona, 7 saites, gaišā un tumšā režīma slēdzis, melna kapsulas poga. Ritinot tā aiziet uz augšu. 390 px platumā izvēlne ir balts panelis pa visu augstumu ar 7 virssaitēm un 12 apakšsaitēm atkāpē.

Ņemam:
- Projekta kartīti ar autora vārdu, vecumu un vietu. Vaibo: segvārds, vecums, grupa.
- Pasākumu kartīti ar birku stūrī. Vaibo birkā raksta vietu skaitu, piemēram, "2 vietas".
- Pauzes pogu katrai rindai, kas pati kustas.
- Statistikas kapsulas (tiešsaistē, ziņas dienā), ja skaitlis nāk no datubāzes.

Neņemam:
- Krāsu pāreju virsraksta vārdā. Mums katra rinda savā plakanā krāsā.
- Serifu virsrakstus. Mums Bricolage Grotesque.
- Bultiņu pogu tekstā. Tā ir aizliegtā AI pazīme.
- Ziedotāju logotipu rindu un viļņotās sadaļu malas.

## clubs.hackclub.com

1. Izkārtojums: pirmais ekrāns ir foto pa visu platumu ar tumšu pārklājumu, centrēts H1 un 3 pogas. Zem tā sarkana josla, kurā slīd 5 frāzes lieliem burtiem. Lapa ir 7162 px 1440 px platumā.
2. Stikls: navigācijas saites ir caurspīdīgā kapsulā ar `blur(8px)` un 1 px gaišu malu, apmēram 380 × 44 px.
3. Kartītes: 60 elementi ar 14 px rādiusu, 16 ar 18 px. Priekšrocību kartītes ir 3 plakanas krāsas (dzeltena, violeta, zila), katra 373 × 360 px. Veikala kartītēm augšējā labajā stūrī balta kapsula ar monētu cenu (50, 55, 70, 73).
4. Kustība: 2 rindas slīd uz sāniem, katrai ir "pauze" poga. Frāžu josla slīd nepārtraukti. Lapā ir 4 aktīvas animācijas.
5. Teksta garums: H1 ir 11 vārdi 3 rindās (107 px). H2 ir 4 līdz 7 vārdi, 2 rindās, otrā rinda citā krāsā (dzeltena, zaļa, oranža). Kartītē 1 teikums.
6. Kājene: tumša, 2 saišu kolonnas ar 19 saitēm, tālrunis un 4 ikonas. Pirms tās beigu teikums 4 rindās un viena poga, ap to 5 uzlīmes.
7. Krāsas: fons #0E0E12. Kartītes ir piesātinātas plakanas krāsas. Pogas sarkanas ar 32 px rādiusu.
8. Navigācija: 83 px, nav fiksēta, ritinot aiziet. 390 px platumā izvēlne ir tumšs nolaižams panelis ar 12 px rādiusu, 5 saites un sarkana poga pa visu platumu apakšā.

Ņemam:
- Uzlīmes ar baltu malu un nelielu pagriezienu kartīšu stūros. Tā ir Vaibo vāka ideja.
- Balvu kartīti ar cenas kapsulu stūrī. Vaibo: "120 XP".
- Divu rindu virsrakstu, kur otrā rinda ir citā krāsā. Tieši DIZAINS.md noteikums.
- Ķēdi "satiec, uztaisi, saņem" ar 3 foto. Vaibo balvu lapā: projekts, XP, balva.

Neņemam:
- Frāžu joslu, kas slīd bez apstājas.
- 11 vārdu H1. Vaibo vākam 3 līdz 4 vārdi.
- Foto ar tumšu pārklājumu kā fonu. Mūsu vāks ir tīrs tumšs laukums uzlīmēm.
- Monētas kā atsevišķu valūtu. Mums ir viena: XP.

## coolors.co

1. Izkārtojums: pirmajā ekrānā kreisajā pusē H1 un 2 pogas, labajā krāsu paletes režģis. Tālāk 8 rīku kartītes 3 kolonnās, 6 resursu kartītes, 3 lietotņu pogas un beigu teikums. Lapa ir 4752 px 1440 px platumā.
2. Stikls: 1 elements ar `blur(5px)`. Galvene ir necaurspīdīgi balta.
3. Kartītes: 27 elementi ar 14 px rādiusu. Rīku kartītes ir apmēram 420 × 340 px, katrai sava gaiša fona krāsa un tumšāks tā paša toņa teksts. Resursu kartītes ir pelēkas #F5F5F5.
4. Kustība: lapā ir 7 animācijas 1440 px platumā un 15 390 px platumā. Logotipu josla slīd. Beigu teikums ir gaiši pelēks, visticamāk iekrāsojas ritinot.
5. Teksta garums: H1 ir 6 vārdi 3 rindās (110 px, Inter 800). Rīku kartītē virsraksts 2 vārdi (apmēram 48 px) un 1 teikums 2 līdz 4 rindās.
6. Kājene: 4 kolonnas ar 39 saitēm un etiķetēm lieliem burtiem ar atstarpēm. 390 px platumā kājene ir 2025 px augsta, gandrīz ceturtdaļa lapas.
7. Krāsas: balts fons. 8 kartītēs 8 toņi (ciāna, zila, violeta, rozā, sarkana, oranža, dzeltena, zaļa), visi vienā gaišumā, tāpēc der kopā.
8. Navigācija: 60 px, fiksēta, balta, ar 1 px apakšmalu. 390 px platumā izvēlne iebrauc no kreisās, apmēram 320 px plata, aiz tās pelēks pārklājums. 8 rīku saites ir katra savā krāsā.

Ņemam:
- Kartītes krāsu un teksta krāsu no viena toņa. Tā Vaibo grupas krāsa iekrāso visu grupu.
- Visus komplekta toņus vienā gaišumā, lai neviens nekliedz.
- Virsrakstu, kas iekrāsojas, kad tam brauc pāri. DIZAINS.md to atļauj.
- Izvēlni, kur katra grupa ir savā krāsā.

Neņemam:
- Etiķetes lieliem burtiem virs sadaļām. Tā ir aizliegtā AI pazīme.
- Bultiņu kartītes apakšā.
- Kājeni ar 39 saitēm.
- 110 px H1 390 px platumā. Coolors virsraksts tur nav ielīdis ekrānā. Vaibo virsrakstu pārbaudām ar garākajiem latviešu vārdiem.

## Discord palīdzības lapas

Avoti: support.discord.com raksti 11074987197975 (Onboarding FAQ), 10394859532823 (Onboarding Examples), 6208479917079 (Forum Channels FAQ), 360030843331 (Enabling Server Discovery), 360023968311 (Server Discovery), 4409308485271 (Discovery Guidelines). Lasīti ar Playwright, jo WebFetch saņēma 403.

### Ienākšana (Community Onboarding)

Fakti:
- Jaunais biedrs atbild uz jautājumiem. Katra atbilde piešķir kanālus, lomas vai abus.
- Jautājumam ir 3 slēdži: "jautāt pirms ienākšanas", "vairākas atbildes", "obligāts".
- Discord iesaka ne vairāk kā 6 atbildes vienam jautājumam un īsus atbilžu nosaukumus. Ja atbilžu ir daudz, aprakstus izmet.
- Ieslēgt var tikai ar vismaz 7 noklusējuma kanāliem. Vismaz 5 no tiem visiem jābūt lasāmiem un rakstāmiem.
- Noteikumus jautājumos neliek. Tos rāda pēc ienākšanas.
- Atbildes var mainīt vēlāk cilnē "Channels & Roles". Kas aiziet un atgriežas, iziet ienākšanu vēlreiz.

Vaibo ņem:
- Viens jautājums "Kas tev patīk?" ar 5 atbildēm (web, spēles, boti, Python, dzelži), vairākas atbildes atļautas. Tie ir lieli krāsaini taustiņi, bez aprakstiem.
- Atbildes uzreiz dod 3 ieteiktās grupas. Grupu solis nav obligāts, to var izlaist.
- Noklusējumā katrs redz galveno grupu ar #čats un #forums, lai pirmais ekrāns nav tukšs.
- Intereses maināmas profilā. Ieraksts `profiles.interests`, laiks `profiles.onboarded_at`.

### Atrašana (Server Discovery)

Fakti:
- Publiskā sarakstā tiek serveris ar vismaz 1000 biedriem, vismaz 8 nedēļas vecs, ar 2FA moderatoriem un nosaukumu bez rupjībām.
- Saturam jābūt piemērotam no 13 gadiem. Jābūt moderatoru komandai.
- Lietotājs pārlūko kategorijas kreisajā joslā (spēles, mūzika, izglītība, zinātne un tehnoloģijas, izklaide, studentu centri) vai meklē pēc atslēgvārda.
- Servera kartītē bija redzamas 5 pēdējās lietotās emocijzīmes.
- Skatītāja režīmā serveri var apskatīt bez pievienošanās. Augšā ir "Join" poga. "Back" serveri izņem no saraksta.

Vaibo ņem:
- "Atklāt" sadaļa ar filtriem pēc tām pašām 5 interesēm, kas ir ienākšanā.
- Grupas kartīte: grupas krāsa kā virsma, nosaukums, 1 teikums, biedru skaits, cik tiešsaistē, 3 pēdējās izmantotās uzlīmes. Privātai grupai tikai nosaukums, biedru skaits un slēdzene.
- Viesis atver publisku grupu un lasa forumu un pasākumus. Augšā josla ar pogu "Iekšā", rakstīšanas lauks paslēpts.
- Bez 1000 biedru sliekšņa. Toties publiskai grupai jābūt vismaz 1 administratoram, un katram ierakstam ir "Ziņot".

### Forums (Forum Channels)

Fakti:
- Tēmas kartītē ir treknraksta virsraksts, birkas un pēc izvēles attēls.
- Birkas var padarīt obligātas. Filtrē, izvēloties vienu vai vairākas birkas.
- Noklusētais skats ir saraksts (teksta sarunām) vai galerija (attēliem).
- Pēc 1 h, 24 h, 3 dienām (noklusējums) vai 1 nedēļas bez aktivitātes tēma pāriet sadaļā "vecākas".
- Piespraust var tikai 1 tēmu. Aizvērtu tēmu var atvērt tikai moderators.
- Rakstot jaunu tēmu, blakus redz foruma noteikumus un pieejamās birkas.
- Meklē pēc virsraksta vārdiem. Tēmai var sekot, lai saņemtu paziņojumus.
- Kārtošana: pēc pēdējās aktivitātes vai pēc izveides datuma. Šis fakts ir no Discord bloga un trešo pušu ceļvežiem, palīdzības lapā tā nav.

Vaibo ņem:
- Saraksta skats pēc noklusējuma. Kartītē virsraksts, līdz 3 birkām, autors, atbilžu skaits, balsis un laiks.
- Birkas katrai grupai (piemēram "jautājums", "palīdzi", "parādu", "resursi"). Viena birka obligāta.
- Kārtošana: "Aktīvās" (noklusējums), "Jaunās", "Balsis". Filtrs pēc vairākām birkām.
- 1 piesprausta tēma grupā. Administrators var tēmu aizvērt.
- Rakstot tēmu, virs lauka 3 rindas noteikumu no grupas.
- Sākumlapas "Par ko runā" ņem 5 svaigākās publiskās tēmas pēc pēdējās aktivitātes.
