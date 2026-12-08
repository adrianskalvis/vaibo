# Vaibo produkts

## Kāpēc jaunietis vispār ienāk
Viena atbilde: Vaibo ir vieta, kur tavs projekts kaut ko dod. Uzlīmi uz vāka, vietu hakatonā un cilvēkus, kas atbild.
Trīs iemesli, kas strādā šim vecumam:
1. Draugi jau ir tur. Kurss vai pulciņš ir grupa, un grupas saite ir tas, ko pārsūta čatā.
2. Kaut kas taustāms par paveikto. Uzlīme profilā uzreiz, balva pa pastu vēlāk.
3. Vietu ir maz. "Palikušas 3 vietas" strādā labāk par jebkuru aprakstu.

## 60 sekunžu noteikums
No sākumlapas līdz pirmajai uzlīmei ir ne vairāk kā 60 sekundes un 4 klikšķi:
1. "Ienākt" un viena poga: Discord, GitHub vai Google.
2. Izvēlies, kas tev patīk (web, spēles, boti, Python, dzelži). Tie ir lieli krāsaini taustiņi, ne forma.
3. Trīs ieteiktās grupas ar pogu "Iekšā". Var izlaist.
4. Tu saņem pirmo uzlīmi un pats uzliec to uz sava vāka.
Pēc tam lietotājs ir grupas sarunā, ne tukšā panelī. Nekādu ceļvežu, uznirstošu padomu un 5 soļu tūru.

## Uzbūve (kā Discord)
- Grupu josla kreisajā malā: tavas grupas, "Atklāt", "+".
- Grupas kanāli: #čats (reāllaikā), #forums (tēmas ar balsošanu), pasākumi, projekti.
- Vidū saturs. Labajā malā biedri un kas ir tiešsaistē.
- Augšā pa labi vienmēr redzams: XP atlikums, dienu sērija, šodienas uzdevums.
- "Atklāt": publiskās grupas un svaigākās publiskās tēmas. To redz arī viesis bez konta.

## Publiskas un privātas grupas
- Publiska grupa: forumu un pasākumus var lasīt jebkurš, arī viesis. Rakstīt var tikai biedrs. Pievienoties var ar vienu klikšķi.
- Privāta grupa: sarakstā redzams tikai nosaukums un biedru skaits ar slēdzenes zīmi. Saturs redzams tikai biedriem. Iekšā tiek ar ielūguma saiti vai administratora apstiprinājumu.
- Kurss vai komanda parasti ir privāta grupa. Pulciņš vai tēma ir publiska.
- Privātās ziņas ir tikai starp draugiem, kas viens otru apstiprinājuši (lēmums 07.12.). Noteikumi ir BACKLOG punktā 9a.

## Klienta prasības lietotāja acīm
| Prasība | Kā lietotājs to redz |
| --- | --- |
| Biedru un pasākumu relācijas | "Mani pasākumi" ar biļeti, kurā ir tavs vārds un vietas numurs |
| Vietu limits | Skaitītājs "17/20" un josla, kas pildās. Kad pilns: "Tu esi 3. rindā." |
| Vairāki administratori | Grupas "kapteiņi" ar nozīmīti, redzami 5 lodziņi, aizņemtie ir pilni |
| Rezerves kopijas | Lietotājs to neredz. Administratora panelī: pēdējās kopijas laiks |
| Maksas abonements | Vaibo+ lapa, kur redzi savu profilu pirms un pēc. Var uzdāvināt draugam |

## Uzlīmes un vāks
Profils ir klēpjdatora vāks. Katra nopelnītā uzlīme ir lieta, ko pats uzvelc, pagriez un pielīmē. Vāku redz citi.
- Uzlīmes dod: pirmā ienākšana, pirmais projekts, dienu sērijas (3, 7, 30), pasākuma apmeklējums, palīdzība forumā.
- Retums: parasta, reta, holo. Vaibo+ dod kustīgas un holo uzlīmes.
- Uzlīmes lieto arī čatā kā reakcijas un ziņas.
- Fiziskās balvas (uzlīmju paka pa pastu, hūdijs) pērk par XP sadaļā "Balvas".

## Vaibo+
Nosaukums paliek "Vaibo+": īss, saprotams bez skaidrošanas, latviski lasās tāpat.
- Ko dod: kustīgas un holo uzlīmes, krāsains vārds čatā, GIF, papildu vāka fons, 2x izložu biļetes, pasākumi 24 h agrāk.
- Dāvināšana: nopērc kodu uz 1, 3 vai 12 mēnešiem un nosūti draugam saiti. Draugs atver saiti un nospiež "Paņemt".
- Tehniski: `profiles.plus_until`. To pagarina Stripe abonements, dāvanu kods vai izlozes balva.

## Saikne ar Discord
- Ienākšana ar Discord pievieno lietotāju Vaibo Discord serverim.
- Katrai grupai ir Discord loma. Pievienojies grupai, saņem lomu.
- Jauns pasākums, jauna foruma tēma un jauns projekts aiziet uz Discord kanālu ar webhook. Tur ir saite atpakaļ uz Vaibo.
- Vēlāk: divvirzienu čats ar gateway botu. Pamatversijā tā nav.
- Ienācis ar GitHub vai Google, lietotājs Discord var piesaistīt vēlāk profilā.

## Ko netaisām
Reddit savienojums, īsti maksājumi, mobilā lietotne.

## Papildinājumi 07.12. vakarā
- GIF un emoji ir visiem. Vaibo+ dod kustīgu avatāru, failus līdz 50 MB, holo uzlīmes, vārda krāsu, vāka fonus, vairāk spēļu vietu, pasākumus 24 h agrāk un 2x biļetes.
- Profila bilde: ievelc attēlu un apgriez. Faili čatā un forumā: ievelc vai ielīmē.
- Grupas var kārtot un likt mapēs kā Discord.
- Draugi un meklēšana ir. Privātās ziņas ir tikai starp apstiprinātiem draugiem.
- Darbnīca: koda redaktors lietotnē ar priekšskatījumu, savām komandām un nosūtīšanu uz GitHub.
- Spēles: darbnīcā uztaisītu spēli var publicēt, un to var spēlēt jebkurš no grupas cilnes, profila vai čata kartītes.
- Klase: grupas veids ar skolotāju, uzdevumiem, termiņiem un atgādinājumiem. Google Classroom uzdevumu imports, kad ir Google Cloud projekts.


## Lēmumi 07.12. 23:11
- Privātās ziņas ir, tikai starp apstiprinātiem draugiem, ar "Bloķēt" un "Ziņot" katrā sarunā.
- Lietotāja profils un iestatījumi ir pilnvērtīgi, demo lietotāji aizpildīti līdz galam.
- Redaktorā nav AI palīga. Ir ātrā koda palaišana kā programiz.com un SQL laboratorija kā skolotāja SQL Lab.
- Maskots Vaibiņš: lūsis ar austiņām un mazu, bet redzamu hūdiju. Skices top 08.12.


## Lēmumi 08.12. 09:10
- Forums ir viens, galvenajā grupā Vaibo, ar grupu birkām un filtriem. Pārējām grupām foruma nav.
- Klikšķis uz lietotāja atver mazu kartīti, pēc tam vidēju logu. Pilnekrāna skats ir tikai sava profila labošanai, ar telefona priekšskatījumu.
- `/help` rāda visas komandas un noformēšanas iespējas.
- Faili un projekta kods ir skatāmi turpat vietnē.
- Projektus var iesniegt līdz 3 dienā.
- Ziņai ir trīs punktu izvēlne: pārsūtīt, saglabāt sev, atzīmēt vairākas. Administrators var piespraust visiem.

- (08.12. 09:20) Koda palaišana un SQL laboratorija ir viena vieta ar nosaukumu "Vaibo Compilo", ar savu pogu grupu joslā. Valodas: HTML, CSS, JS, Python, PHP, C, C++ un SQL ar funkcijām.
