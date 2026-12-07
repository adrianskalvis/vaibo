// Foruma tēmas, 2. daļa: Discord boti, Game Jam LV, Linux, privātās grupas.
import type { DemoTopic } from "./data-forum-1";

export const TOPICS_2: readonly DemoTopic[] = [
  // Discord botu darbnīca
  {
    club: "discord-botu-darbnica", author: "typescript_tija", daysAgo: 16, tags: ["jautājums"],
    title: "Kā botam piešķirt lomu ar reakciju?",
    body: "Gribu, lai, uzspiežot reakciju uz ziņas, cilvēks dabū lomu \"Python\".",
    answers: [
      { a: "botu_baiba", t: "Klausies on_raw_reaction_add, pārbaudi ziņas ID un emoji, tad `member.add_roles(loma)`." },
      { a: "bitu_bruno", t: "Bota lomai serverī jābūt augstāk par lomu, ko tas dod. Citādi būs 403 Forbidden." },
      { a: "midnight_merge", t: "Mūsdienās var arī ar pogām. Tās ir vieglāk saprotamas nekā reakcijas." },
    ],
  },
  {
    club: "discord-botu-darbnica", author: "kafijas_kods", daysAgo: 19, tags: ["pasākumi"],
    title: "Discord bots vienā vakarā: kas jāatnes",
    body: "Klēpjdators, Python 3.11 vai jaunāks un Discord konts. Serveri testam izveidosim uz vietas.",
    answers: [
      { a: "python_pupa", t: "Vai der arī skolas dators?" },
      { a: "bitu_bruno", t: "Der, ja vari instalēt pakotnes. Citādi ņem savu.", re: 0 },
    ],
  },
  {
    club: "discord-botu-darbnica", author: "adrians-demo", daysAgo: 26, tags: ["resursi"],
    title: "Noderīgas saites botu taisīšanai",
    body: "discord.py dokumentācija, Discord Developer Portal un discord.js guide. Pielieciet savas.",
    answers: [
      { a: "botu_baiba", t: "Discord API dokumentācijā ir sadaļa par rate limitiem. Noder, kad bots sāk saņemt 429." },
    ],
  },

  // Game Jam LV
  {
    club: "game-jam-lv", author: "ram_ralfs", daysAgo: 0, tags: ["jautājums"],
    title: "Godot vai Unity pirmajai spēlei?",
    body: "Gribu uztaisīt 2D platformeri. Ar ko sākt?",
    answers: [
      { a: "godot_gundega", t: "Godot. Lejupielāde ir 100 MB, atveras 3 sekundēs, un 2D tur ir ļoti ērts." },
      { a: "spritu_peteris", t: "GDScript izskatās pēc Python. Ja Python zini, sāksi pirmajā vakarā." },
      { a: "tumsais_rezims", t: "Unity, ja gribi vēlāk strādāt ar C#. Bet pirmajai spēlei Godot." },
    ],
  },
  {
    club: "game-jam-lv", author: "konsoles_kate", daysAgo: 2, tags: ["palīdzība"],
    title: "Tēls izkrīt cauri grīdai",
    body: "CharacterBody2D krīt cauri TileMap. Kolīzijas forma ir pielikta.",
    answers: [
      { a: "godot_gundega", t: "TileSet vajag Physics Layer, un pašām flīzēm jāuzzīmē kolīzijas poligoni. Bez tā TileMap neko neaptur." },
      { a: "spritu_peteris", t: "Pārbaudi arī collision layer un mask. Tēla maskai jāredz grīdas slānis." },
      { a: "konsoles_kate", t: "Flīzēm nebija poligonu. Tagad stāv.", re: 0 },
    ],
  },
  {
    club: "game-jam-lv", author: "spritu_peteris", daysAgo: 4, tags: ["resursi"],
    title: "Bezmaksas skaņas un mūzika džemam",
    body: "Kur ņemt skaņas efektus, ko drīkst izmantot?",
    answers: [
      { a: "godot_gundega", t: "freesound.org, tikai skaties licenci. CC0 var lietot bez atsauces." },
      { a: "pikselu_paula", t: "jsfxr skaņas uztaisa pārlūkā pāris klikšķos. Lieliski 8 bitu spēlēm." },
      { a: "tumsais_rezims", t: "Kenney mājaslapā ir skaņu pakas ar CC0." },
    ],
  },
  {
    club: "game-jam-lv", author: "nulle_viens", daysAgo: 7, tags: ["jautājums"],
    title: "Kā spēlē saglabāt rezultātu?",
    body: "Gribu saglabāt labāko rezultātu, lai tas paliek arī pēc spēles aizvēršanas.",
    answers: [
      { a: "godot_gundega", t: "Godot: ConfigFile un ceļš `user://save.cfg`. 5 rindas koda." },
      { a: "bugu_mednieks", t: "Web versijā user:// glabājas pārlūkā, tāpēc dzēšot pārlūka datus rezultāts pazūd." },
    ],
  },
  {
    club: "game-jam-lv", author: "godot_gundega", daysAgo: 9, tags: ["pasākumi"],
    title: "Ziemas spēļu džems: tēmu idejas",
    body: "Tēmu izvēlēsimies balsojumā. Rakstiet idejas, pa vienai katrā atbildē.",
    answers: [
      { a: "pikselu_paula", t: "Viena poga." },
      { a: "spritu_peteris", t: "Tu esi ļaundaris." },
      { a: "ram_ralfs", t: "Viss ir sasalis." },
      { a: "frontend_fricis", t: "Mazāk ir vairāk." },
      { a: "kafijas_kods", t: "Pēdējā kafijas krūze." },
    ],
  },
  {
    club: "game-jam-lv", author: "frontend_fricis", daysAgo: 12, tags: ["projekts"],
    title: "Spēle pārlūkā ar canvas, bez dzinēja",
    body: "Uztaisīju čūskas spēli ar tīru JS un canvas. 180 rindas. Ko pievienot?",
    answers: [
      { a: "godot_gundega", t: "Ātrumu, kas pieaug ar katru ābolu. Un skaņu, kad apēd." },
      { a: "cache_kristaps", t: "requestAnimationFrame setInterval vietā. Kustība būs gludāka." },
    ],
  },
  {
    club: "game-jam-lv", author: "dark_mode_dace", daysAgo: 16, tags: ["jautājums"],
    title: "Kā uzzīmēt pikseļu grafiku, ja neprotu zīmēt?",
    body: "Programmēt protu, zīmēt nemaz. Džemā spēle izskatās briesmīgi.",
    answers: [
      { a: "spritu_peteris", t: "Sāc ar 16x16 un 4 krāsām. Mazāks izmērs piedod vairāk kļūdu." },
      { a: "pikselu_paula", t: "Aseprite vai bezmaksas LibreSprite. Paņem gatavu paleti no lospec.com." },
      { a: "godot_gundega", t: "Džemā drīkst lietot gatavas pakas. Vērtē spēli, ne zīmējumus." },
    ],
  },
  {
    club: "game-jam-lv", author: "tumsais_rezims", daysAgo: 22, tags: ["pārējais"],
    title: "Kāda bija jūsu pirmā spēle?",
    body: "Manējā bija Pong Scratch vidē 7. klasē.",
    answers: [
      { a: "godot_gundega", t: "Labirints PowerPointā ar hipersaitēm." },
      { a: "ram_ralfs", t: "Minecraft mods, kas pievienoja vienu zobenu." },
      { a: "spritu_peteris", t: "Teksta piedzīvojums Python, 40 if pēc kārtas." },
      { a: "hakatona_helmuts", t: "Karātavas uz kalkulatora." },
    ],
  },

  // Linux un homelab
  {
    club: "linux-homelab", author: "wifi_vilnis", daysAgo: 1, tags: ["jautājums"],
    title: "Kuru Linux likt vecam klēpjdatoram?",
    body: "Klēpjdators no 2014. gada, 4 GB RAM. Windows 10 tur ir ļoti lēns.",
    answers: [
      { a: "linux_liene", t: "Linux Mint XFCE. Izskatās pazīstami un 4 GB pietiek." },
      { a: "vim_viktorija", t: "Ja ir HDD, nopērc lētu SSD par 20 eiro. Tas dos vairāk nekā jebkura sistēma." },
      { a: "homelab_hugo", t: "Ja tas būs serveris, Debian bez grafiskās vides." },
    ],
  },
  {
    club: "linux-homelab", author: "raspi_rolands", daysAgo: 3, tags: ["palīdzība"],
    title: "Pi-hole bloķē arī vajadzīgas lapas",
    body: "Pēc Pi-hole uzstādīšanas neiet bankas lapa un viens spēļu veikals.",
    answers: [
      { a: "homelab_hugo", t: "Query Log parāda, kurš domēns bloķēts. Ieliec to atļauto sarakstā (Allowlist)." },
      { a: "servera_sargs", t: "Sāc ar vienu sarakstu. Ja ieliec 10 sarakstus uzreiz, salūzīs puse interneta." },
      { a: "raspi_rolands", t: "Bija 6 saraksti. Atstāju 2, viss strādā.", re: 1 },
    ],
  },
  {
    club: "linux-homelab", author: "git_gatis", daysAgo: 5, tags: ["jautājums"],
    title: "Ko nozīmē chmod 755?",
    body: "Pamācībā teikts palaist chmod 755 skripts.sh. Ko tieši tas dara?",
    answers: [
      { a: "vim_viktorija", t: "Trīs cipari: īpašnieks, grupa, pārējie. 7 ir lasīt, rakstīt, palaist. 5 ir lasīt un palaist." },
      { a: "linux_liene", t: "Skriptam pietiek ar `chmod +x skripts.sh`. Tas pieliek tikai palaišanas tiesības." },
    ],
  },
  {
    club: "linux-homelab", author: "servera_sargs", daysAgo: 8, tags: ["projekts"],
    title: "Mans homelab: 2 Pi un vecs dators",
    body: "Pi 4 ar Pi-hole, Pi 3 ar Home Assistant, vecajā datorā Proxmox ar 3 virtuālajām mašīnām.",
    answers: [
      { a: "homelab_hugo", t: "Kā taisi rezerves kopijas Proxmox?" },
      { a: "servera_sargs", t: "Proxmox Backup uz ārējo disku katru nakti 3:00.", re: 0 },
      { a: "ram_ralfs", t: "Cik tas viss tērē elektrību?" },
      { a: "servera_sargs", t: "Kopā ap 45 W. Mēnesī apmēram 6 eiro.", re: 2 },
    ],
  },
  {
    club: "linux-homelab", author: "nulle_viens", daysAgo: 11, tags: ["jautājums"],
    title: "Kā piekļūt mājas serverim no skolas?",
    body: "Gribu no skolas atvērt savu Jellyfin. Portus atvērt rūterī negribu.",
    answers: [
      { a: "homelab_hugo", t: "Tailscale. Uzinstalē uz servera un telefona, tie redz viens otru kā vienā tīklā." },
      { a: "ping_pongs", t: "WireGuard pats arī der, bet tam rūterī jāatver viens UDP ports." },
      { a: "servera_sargs", t: "Skolas tīkls var bloķēt UDP. Tailscale tad strādā caur relejiem, lēnāk, bet strādā." },
    ],
  },
  {
    club: "linux-homelab", author: "debug_dainis", daysAgo: 14, tags: ["jautājums", "palīdzība"],
    title: "Docker konteiners pēc restarta pazūd",
    body: "Pēc datora restarta mans konteiners neieslēdzas pats.",
    answers: [
      { a: "homelab_hugo", t: "Pievieno `--restart unless-stopped` vai compose failā `restart: unless-stopped`." },
      { a: "linux_liene", t: "Un pārbaudi, vai pats Docker serviss ieslēdzas: `systemctl enable docker`." },
    ],
  },
  {
    club: "linux-homelab", author: "linux_liene", daysAgo: 19, tags: ["resursi"],
    title: "Komandas, ko jāzina pirmajā nedēļā",
    body: "ls, cd, pwd, cp, mv, rm, cat, less, grep, sudo, apt. Ko vēl pieliktu?",
    answers: [
      { a: "vim_viktorija", t: "man. Piemēram, `man grep` parāda visu par grep." },
      { a: "servera_sargs", t: "htop un df -h. Redzi, kas ēd atmiņu un vietu." },
      { a: "ping_pongs", t: "ip a un ping. Pirmais, ko daru, kad neiet internets." },
    ],
  },
  {
    club: "linux-homelab", author: "arduino_arturs", daysAgo: 25, tags: ["pārējais"],
    title: "Lēta rūtera ieteikums homelab",
    body: "Budžets 60 eiro. Gribu VLAN un normālu Wi-Fi.",
    answers: [],
  },

  // DP2-1 kurss (privāta)
  {
    club: "dp2-1-kurss", author: "sql_selga", daysAgo: 1, tags: ["jautājums"],
    title: "Datubāzu mājasdarbs: LEFT JOIN vai INNER JOIN?",
    body: "3. uzdevumā vajag visus skolēnus, arī tos, kam nav atzīmju. Kuru JOIN lietot?",
    answers: [
      { a: "komits_kaspars", t: "LEFT JOIN no skolēnu tabulas. INNER JOIN izmetīs tos, kam nav atzīmju." },
      { a: "regex_rihards", t: "Un vidējo rēķini ar `coalesce(avg(atzime), 0)`, citādi būs NULL." },
    ],
  },
  {
    club: "dp2-1-kurss", author: "python_pupa", daysAgo: 2, tags: ["palīdzība"],
    title: "Kad jāiesniedz Python projekts?",
    body: "Nokavēju pirmdienas stundu. Termiņš ir šonedēļ vai nākamnedēļ?",
    answers: [
      { a: "komits_kaspars", t: "Piektdien līdz 23:59 e-klasē. Saite uz GitHub repozitoriju." },
      { a: "lapu_lauma", t: "Un README jāapraksta, kā palaist. Par to ir 2 punkti." },
    ],
  },
  {
    club: "dp2-1-kurss", author: "kods_un_kakis", daysAgo: 4, tags: ["jautājums"],
    title: "Kā sadalīt darbu grupas projektā Git?",
    body: "Mēs esam 3, un katru reizi ir konflikti main zarā.",
    answers: [
      { a: "git_gatis", t: "Katram savs zars katrai funkcijai. main tikai caur pull request." },
      { a: "midnight_merge", t: "Pirms darba sākšanas `git pull`. Puse konfliktu pazūd tikai no tā." },
      { a: "komits_kaspars", t: "Un nesadaliet vienu failu trīs cilvēkiem. Katram savs fails vai modulis." },
    ],
  },
  {
    club: "dp2-1-kurss", author: "ram_ralfs", daysAgo: 6, tags: ["pārējais"],
    title: "Kurš rīt brauc uz prakses vietas apskati?",
    body: "Autobuss 8:10 no tehnikuma. Varam braukt kopā.",
    answers: [
      { a: "wifi_vilnis", t: "Es braucu." },
      { a: "dark_mode_dace", t: "Es arī, satiekamies pie ieejas 8:00." },
    ],
  },
  {
    club: "dp2-1-kurss", author: "konsoles_kate", daysAgo: 10, tags: ["resursi"],
    title: "Konspekts: SQL GROUP BY un HAVING",
    body: "WHERE filtrē rindas pirms grupēšanas, HAVING filtrē grupas pēc tās. Piemērs: `select klase, avg(atzime) from atzimes group by klase having avg(atzime) > 7;`",
    answers: [
      { a: "sql_selga", t: "Labs. Pieliec vēl, ka SELECT var lietot tikai kolonnas no GROUP BY vai agregātfunkcijas." },
      { a: "tabs_nevis_spaces", t: "Paldies, pirms eksāmena izlasīšu vēlreiz." },
    ],
  },
  {
    club: "dp2-1-kurss", author: "debug_dainis", daysAgo: 15, tags: ["jautājums"],
    title: "Vai drīkst lietot ChatGPT kursa darbā?",
    body: "Skolotāja teica kaut ko par to, bet neatceros precīzi.",
    answers: [
      { a: "komits_kaspars", t: "Drīkst, bet README jāieraksta, kur un kā lietoji. Un jāprot izskaidrot katru rindu aizstāvēšanā." },
    ],
  },

  // Hakatona komanda Bitkrāsa (privāta)
  {
    club: "hakatona-komanda-bitkrasa", author: "hakatona_helmuts", daysAgo: 2, tags: ["projekts"],
    title: "Plāns 24 h hakatonam",
    body: "Frontend: Fricis un Tija. API: Jete. Prezentācija un dizains: es. Pirmās 2 stundas tikai plānojam.",
    answers: [
      { a: "frontend_fricis", t: "Next.js un Tailwind, lai nav jādomā par iestatīšanu." },
      { a: "json_jete", t: "API uzrakstīšu ar Hono, datubāze SQLite. Pietiks." },
      { a: "typescript_tija", t: "Sagatavošu repozitoriju un CI jau iepriekš, lai sākumā nezaudējam stundu." },
    ],
  },
  {
    club: "hakatona-komanda-bitkrasa", author: "midnight_merge", daysAgo: 5, tags: ["jautājums"],
    title: "Ko ņemt līdzi uz hakatonu?",
    body: "Pirmais 24 h hakatons. Ko jūs ņemat?",
    answers: [
      { a: "hakatona_helmuts", t: "Lādētāju, pagarinātāju, austiņas, siltas zeķes. Naktī aktu zālē ir auksti." },
      { a: "frontend_fricis", t: "Un otro ekrānu, ja vari to aiznest." },
    ],
  },

  // Robotikas pulciņš (privāta)
  {
    club: "robotikas-pulcins", author: "lodetajs_laris", daysAgo: 3, tags: ["palīdzība"],
    title: "Servo motors trīc un neturas vietā",
    body: "SG90 servo pie Arduino trīc, kad tam liek stāvēt 90 grādos.",
    answers: [
      { a: "arduino_arturs", t: "Visticamāk barošana. Servo nebaro no Arduino 5V, ņem atsevišķu barošanu un savieno GND." },
      { a: "nulle_viens", t: "Pieliec kondensatoru 470 µF pie servo barošanas. Mums palīdzēja." },
    ],
  },
  {
    club: "robotikas-pulcins", author: "wifi_vilnis", daysAgo: 7, tags: ["jautājums"],
    title: "Arduino vai ESP32 laikapstākļu stacijai?",
    body: "Gribu sūtīt temperatūru uz telefonu.",
    answers: [
      { a: "arduino_arturs", t: "ESP32. Tam ir Wi-Fi iekšā, un tas maksā mazāk nekā Uno." },
      { a: "raspi_rolands", t: "Datus var sūtīt uz Home Assistant ar MQTT. Tad telefonā redzi grafiku." },
      { a: "lodetajs_laris", t: "Sensoram ņem BME280, nevis DHT11. Tas ir daudz precīzāks." },
    ],
  },
  {
    club: "robotikas-pulcins", author: "arduino_arturs", daysAgo: 13, tags: ["pasākumi"],
    title: "Līnijsekotāja sacensības janvārī",
    body: "Trase būs 214. kabinetā. Uzvar ātrākais aplis bez nobraukšanas. Komandās pa 2.",
    answers: [
      { a: "lodetajs_laris", t: "Es un Rolands būsim komanda." },
      { a: "servera_sargs", t: "Vai drīkst lietot savu šasiju, nevis pulciņa?" },
      { a: "arduino_arturs", t: "Drīkst, izmērs līdz 15 x 15 cm.", re: 1 },
    ],
  },
];
