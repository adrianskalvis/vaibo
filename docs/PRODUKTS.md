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
- Divu cilvēku privāto ziņu nav. Mazākā privātā telpa ir grupa, kurā ir administrators.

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
Privātās ziņas, Reddit savienojums, īsti maksājumi, kods pārlūkā, mobilā lietotne.
