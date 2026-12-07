// Foruma tēmas, 1. daļa: VTDT Web, Python pirmie soļi, Discord botu darbnīca.
export type ForumTag = "jautājums" | "palīdzība" | "projekts" | "resursi" | "pasākumi" | "pārējais";

export type DemoAnswer = {
  a: string;
  t: string;
  // atbilde uz citu šīs tēmas atbildi (indekss masīvā)
  re?: number;
};

export type DemoTopic = {
  club: string;
  author: string;
  title: string;
  body: string;
  tags: ForumTag[];
  daysAgo: number;
  answers: DemoAnswer[];
};

export const TOPICS_1: readonly DemoTopic[] = [
  // VTDT Web
  {
    club: "vtdt-web", author: "lapu_lauma", daysAgo: 1, tags: ["jautājums", "palīdzība"],
    title: "Kā nocentrēt div pa vidu ekrānam?",
    body: "Gribu, lai pieteikšanās kartīte stāv tieši ekrāna vidū. margin: auto centrē tikai horizontāli. Ko daru nepareizi?",
    answers: [
      { a: "css_cirka", t: "Vecākam elementam: `display: grid; place-items: center; min-height: 100vh;`. Tas arī viss." },
      { a: "frontend_fricis", t: "Ar flex tāpat: `display: flex; justify-content: center; align-items: center;`. Bet vecākam vajag augstumu, citādi nav kur centrēt." },
      { a: "lapu_lauma", t: "Grid variants nostrādāja. Augstuma man nebija, tāpēc nekas nekustējās. Paldies.", re: 0 },
    ],
  },
  {
    club: "vtdt-web", author: "konsoles_kate", daysAgo: 3, tags: ["jautājums"],
    title: "fetch atgriež Promise, nevis datus",
    body: "Rakstu `const dati = fetch('/api/pasakumi').json()` un dabūju kļūdu, ka json nav funkcija. Kā pareizi?",
    answers: [
      { a: "json_jete", t: "fetch atgriež Promise. Vajag gaidīt divreiz: `const res = await fetch(url); const dati = await res.json();`. Funkcijai jābūt async." },
      { a: "typescript_tija", t: "Un pārbaudi `res.ok`, pirms lasi json. 404 lapa arī ir atbilde, fetch par to kļūdu neizmet." },
    ],
  },
  {
    club: "vtdt-web", author: "git_gatis", daysAgo: 6, tags: ["resursi"],
    title: "Bezmaksas hostings mācību projektam",
    body: "Kur var bez maksas ielikt statisku lapu ar savu domēnu? Kursam jāiesniedz saite līdz piektdienai.",
    answers: [
      { a: "pikselu_paula", t: "GitHub Pages. Repozitorija iestatījumos Pages, izvēlies zaru main. Pēc minūtes lapa ir tiešsaistē." },
      { a: "frontend_fricis", t: "Vercel vai Netlify, ja ir Next.js vai Vite. Pieslēdz GitHub, un katrs push izvietojas pats." },
      { a: "cache_kristaps", t: "Savs domēns maksā apmēram 10 eiro gadā. Pats hostings visās trijās vietās ir bez maksas." },
    ],
  },
  {
    club: "vtdt-web", author: "dark_mode_dace", daysAgo: 8, tags: ["jautājums", "palīdzība"],
    title: "Tumšais režīms ar CSS mainīgajiem",
    body: "Gribu pārslēdzamu tumšo režīmu. Vai katrai krāsai jāraksta divas klases?",
    answers: [
      { a: "css_cirka", t: "Nē. Krāsas liec `:root` kā mainīgos, piemēram `--fons` un `--teksts`. Tumšajam režīmam `[data-theme=dark]` pārraksti tikai mainīgos." },
      { a: "tumsais_rezims", t: "Un `prefers-color-scheme: dark` kā noklusējums, ja lietotājs nav izvēlējies pats." },
      { a: "kafijas_kods", t: "Izvēli glabā localStorage, citādi pēc pārlādes atkal būs gaišs." },
      { a: "dark_mode_dace", t: "Sanāca ar 12 mainīgajiem. Pārslēgšana ir viena rinda JS.", re: 0 },
    ],
  },
  {
    club: "vtdt-web", author: "pikselu_paula", daysAgo: 2, tags: ["pasākumi"],
    title: "Git no nulles: ko sagatavot pirms nodarbības",
    body: "Nākamnedēļ Git nodarbība Discord. Lūdzu uzinstalē Git un izveido GitHub kontu. Ja kaut kas neiet, raksti šeit.",
    answers: [
      { a: "midnight_merge", t: "Windows lietotājiem: Git for Windows, instalējot atstāj noklusējuma iestatījumus." },
      { a: "lapu_lauma", t: "Vai VS Code arī vajag?" },
      { a: "pikselu_paula", t: "Vēlams. Bet var arī tikai ar termināli.", re: 1 },
    ],
  },
  {
    club: "vtdt-web", author: "kafijas_kods", daysAgo: 11, tags: ["jautājums"],
    title: "useEffect izpildās divreiz",
    body: "Next.js izstrādes režīmā mans useEffect izsauc API divreiz. Vai tā ir kļūda manā kodā?",
    answers: [
      { a: "typescript_tija", t: "Tas ir React Strict Mode izstrādes režīmā. Produkcijā izpildīsies vienreiz." },
      { a: "frontend_fricis", t: "Ja dati nāk no API, labāk tos ielādē servera komponentē. Tad useEffect vispār nevajag." },
    ],
  },
  {
    club: "vtdt-web", author: "regex_rihards", daysAgo: 14, tags: ["jautājums"],
    title: "Kāpēc mana lapa telefonā ir sīka?",
    body: "Datorā viss izskatās labi, telefonā lapa ir sīka un jātuvina ar pirkstiem. Media queries ir uzrakstītas.",
    answers: [
      { a: "css_cirka", t: "Trūkst `<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">` iekš head. Bez tā telefons izliekas par datoru." },
      { a: "regex_rihards", t: "Tieši tas. Viena rinda un viss strādā.", re: 0 },
    ],
  },
  {
    club: "vtdt-web", author: "sql_selga", daysAgo: 17, tags: ["resursi"],
    title: "Labākā vieta, kur mācīties JavaScript latviski?",
    body: "Kursa biedri prasa materiālus latviski. Angliski ir daudz, latviski maz. Ko ieteiktu?",
    answers: [
      { a: "stack_toms", t: "Latviski labu kursu gandrīz nav. MDN latviski nav, bet angliski tas ir labākais." },
      { a: "json_jete", t: "javascript.info ir labi izskaidrots. Ar tulkotāju pārlūkā var lasīt arī latviski." },
      { a: "komits_kaspars", t: "Varam paši uzrakstīt īsu konspektu šeit forumā. Es varu sākt ar masīviem." },
    ],
  },
  {
    club: "vtdt-web", author: "lapu_lauma", daysAgo: 20, tags: ["projekts"],
    title: "Mans pirmais portfolio: ko labot?",
    body: "Uztaisīju portfolio ar 3 projektiem. Saite profilā. Lūdzu godīgi pasakiet, ko uzlabot.",
    answers: [
      { a: "pikselu_paula", t: "Pie katra projekta pieliec saiti uz kodu un vienu teikumu, ko tieši tu darīji." },
      { a: "frontend_fricis", t: "Bildes ir 4 MB katra. Saspied tās webp formātā, lapa ielādēsies 3 reizes ātrāk." },
      { a: "cache_kristaps", t: "Lighthouse rāda pieejamību 72. Pieliec alt tekstus bildēm." },
      { a: "lapu_lauma", t: "Saspiedu bildes, tagad 400 KB kopā. Alt teksti arī ir.", re: 1 },
    ],
  },
  {
    club: "vtdt-web", author: "hakatona_helmuts", daysAgo: 4, tags: ["pasākumi", "jautājums"],
    title: "24 h web hakatons: meklēju komandu",
    body: "Protu Node.js un mazliet React. Meklēju 2 cilvēkus, labāk kādu, kas zīmē dizainu.",
    answers: [
      { a: "dark_mode_dace", t: "Es varu taisīt dizainu Figmā. Kodēju lēni, bet saprotu CSS." },
      { a: "konsoles_kate", t: "Es arī gribu. Esmu tikai pirmajā kursā, vai tas der?" },
      { a: "hakatona_helmuts", t: "Der. Hakatonā svarīgāk ir pabeigt, nevis zināt visu.", re: 1 },
    ],
  },
  {
    club: "vtdt-web", author: "midnight_merge", daysAgo: 23, tags: ["pārējais"],
    title: "Tailwind vai parasts CSS?",
    body: "Skolotājs saka, ka jāmācās parasts CSS. Draugi visi lieto Tailwind. Ar ko sākt?",
    answers: [
      { a: "css_cirka", t: "Sāc ar parastu CSS. Tailwind ir tās pašas īpašības ar citiem nosaukumiem. Bez pamatiem būs grūti." },
      { a: "frontend_fricis", t: "Es lietoju Tailwind, bet tikai tāpēc, ka zinu, kas notiek zem tā." },
      { a: "tumsais_rezims", t: "Pamati 2 mēnešus, tad Tailwind. Tā darīju es." },
    ],
  },
  {
    club: "vtdt-web", author: "cache_kristaps", daysAgo: 27, tags: ["jautājums"],
    title: "Kas ir CORS kļūda un kā to salabot?",
    body: "Mana lapa uz localhost:5173 sauc API uz localhost:3000, un pārlūks raksta CORS kļūdu.",
    answers: [
      { a: "json_jete", t: "Cits ports nozīmē citu izcelsmi (origin), un pārlūks neļauj lasīt atbildi, ja serveris to neatļauj. Serverim jāatbild ar `Access-Control-Allow-Origin`. Express tam ir pakotne cors." },
      { a: "typescript_tija", t: "Vite iestatījumos var ielikt proxy. Tad pārlūks domā, ka API ir tajā pašā adresē." },
    ],
  },

  // Python pirmie soļi
  {
    club: "python-pirmie-soli", author: "python_pupa", daysAgo: 0, tags: ["jautājums", "palīdzība"],
    title: "input() vienmēr atgriež tekstu?",
    body: "Rakstu `vecums = input()` un `vecums + 1` dod kļūdu. Es taču ievadīju skaitli.",
    answers: [
      { a: "stack_toms", t: "Jā, input vienmēr atgriež str. Vajag `vecums = int(input())`." },
      { a: "bugu_mednieks", t: "Un ja kāds ievada burtus, int izmetīs ValueError. Ieliec to try/except blokā." },
    ],
  },
  {
    club: "python-pirmie-soli", author: "tabs_nevis_spaces", daysAgo: 2, tags: ["jautājums"],
    title: "IndentationError, bet atkāpes izskatās pareizi",
    body: "Kods izskatās pareizi, bet Python saka IndentationError 12. rindā.",
    answers: [
      { a: "sintakses_sandis", t: "Tev sajaukti tabi un atstarpes. VS Code apakšā spied \"Spaces: 4\" un izvēlies Convert Indentation to Spaces." },
      { a: "tabs_nevis_spaces", t: "Bija tabs vienā rindā. Ironiski, ņemot vērā manu segvārdu.", re: 0 },
      { a: "kods_un_kakis", t: "Ieslēdz redaktorā atstarpju rādīšanu. Tad redzi uzreiz." },
    ],
  },
  {
    club: "python-pirmie-soli", author: "kods_un_kakis", daysAgo: 4, tags: ["jautājums"],
    title: "Kāda atšķirība starp sarakstu un kortežu?",
    body: "Skolotājs teica, ka tuple ir kā list, bet nemaināms. Kāpēc tad vispār to lietot?",
    answers: [
      { a: "stack_toms", t: "Kortežs var būt vārdnīcas atslēga, saraksts nevar. Piemēram koordinātes `(x, y)` kā atslēga." },
      { a: "regex_rihards", t: "Un tas parāda nolūku: šie dati nemainīsies. Funkcija, kas atgriež divas vērtības, atgriež kortežu." },
      { a: "debug_dainis", t: "Kortežs arī aizņem mazliet mazāk atmiņas. Bet tas ir sīkums." },
    ],
  },
  {
    club: "python-pirmie-soli", author: "botu_baiba", daysAgo: 5, tags: ["palīdzība"],
    title: "pip install strādā, bet import nē",
    body: "Uzinstalēju requests ar pip, bet `import requests` saka ModuleNotFoundError.",
    answers: [
      { a: "bugu_mednieks", t: "Tev ir divi Python. Instalē ar `python -m pip install requests`, tad tas nonāks tajā Python, ar ko palaid." },
      { a: "homelab_hugo", t: "Labāk taisi virtuālo vidi: `python -m venv .venv`. Katram projektam savas pakotnes." },
      { a: "sintakses_sandis", t: "VS Code apakšā labajā stūrī pārbaudi, kurš interpretators ir izvēlēts." },
      { a: "botu_baiba", t: "python -m pip palīdzēja. venv uztaisīšu nākamajam projektam.", re: 0 },
    ],
  },
  {
    club: "python-pirmie-soli", author: "nulle_viens", daysAgo: 7, tags: ["jautājums"],
    title: "Kāpēc 0.1 + 0.2 nav 0.3?",
    body: "print(0.1 + 0.2) izdrukā 0.30000000000000004. Vai mans dators ir salūzis?",
    answers: [
      { a: "regex_rihards", t: "Nav. Datori glabā daļskaitļus binārā formā, un 0.1 tur nevar uzrakstīt precīzi." },
      { a: "stack_toms", t: "Naudai lieto `decimal.Decimal` vai skaiti centos kā int. Salīdzināšanai `math.isclose`." },
    ],
  },
  {
    club: "python-pirmie-soli", author: "python_pupa", daysAgo: 9, tags: ["resursi"],
    title: "Ar kādiem uzdevumiem trenēties?",
    body: "Pamatus izgāju. Kur dabūt uzdevumus, kas nav pārāk grūti?",
    answers: [
      { a: "stack_toms", t: "Advent of Code pirmās 5 dienas katru gadu ir labas iesācējam. Pārējās ir grūtas." },
      { a: "sintakses_sandis", t: "Exercism Python sadaļā ir mentori, kas izlasa tavu kodu." },
      { a: "json_jete", t: "Un Vaibo dienas uzdevums. 5 minūtes dienā arī skaitās." },
    ],
  },
  {
    club: "python-pirmie-soli", author: "linux_liene", daysAgo: 12, tags: ["projekts"],
    title: "Uztaisīju skriptu, kas sakārto lejupielādes",
    body: "Skripts sakārto Downloads mapi pa apakšmapēm pēc paplašinājuma: bildes, PDF, zip. 40 rindas ar pathlib.",
    answers: [
      { a: "homelab_hugo", t: "Pieliec cron vai Task Scheduler, lai palaižas pats katru vakaru." },
      { a: "bugu_mednieks", t: "Ko tas dara, ja mērķa mapē jau ir fails ar tādu pašu nosaukumu?" },
      { a: "linux_liene", t: "Pārrakstīja. Tagad pieliek numuru beigās.", re: 1 },
    ],
  },
  {
    club: "python-pirmie-soli", author: "ping_pongs", daysAgo: 15, tags: ["jautājums"],
    title: "Kā nolasīt CSV failu bez pandas?",
    body: "Skolas datorā nedrīkst instalēt pakotnes. Vajag nolasīt CSV ar atzīmēm un izrēķināt vidējo.",
    answers: [
      { a: "stack_toms", t: "Ir iebūvēts modulis csv. `csv.DictReader(f)` dod katru rindu kā vārdnīcu." },
      { a: "sql_selga", t: "Excel ar latviešu iestatījumiem CSV saglabā ar semikolu. Tad `csv.reader(f, delimiter=';')`." },
      { a: "ping_pongs", t: "Semikols bija vainīgais. Strādā.", re: 1 },
    ],
  },
  {
    club: "python-pirmie-soli", author: "debug_dainis", daysAgo: 18, tags: ["pārējais"],
    title: "Kuru redaktoru lietojat Python?",
    body: "Pašlaik IDLE. Vai ir vērts pāriet?",
    answers: [
      { a: "sintakses_sandis", t: "VS Code ar Python paplašinājumu. Bez maksas un ir atkļūdotājs." },
      { a: "homelab_hugo", t: "PyCharm Community, ja patīk, ka viss ir vienā vietā." },
      { a: "vim_viktorija", t: "Neovim. Bet iesācējam to neieteiktu." },
      { a: "tabs_nevis_spaces", t: "Thonny, ja gribi redzēt mainīgos soli pa solim. Skolās to lieto." },
    ],
  },
  {
    club: "python-pirmie-soli", author: "komits_kaspars", daysAgo: 21, tags: ["jautājums"],
    title: "Ko nozīmē if __name__ == \"__main__\"?",
    body: "Redzu to visur, bet nesaprotu, kāpēc to vajag.",
    answers: [
      { a: "stack_toms", t: "Kods zem tā izpildās tikai, ja failu palaid tieši. Ja failu importē, tas neizpildās." },
      { a: "regex_rihards", t: "Tāpēc var vienā failā turēt funkcijas un testa palaišanu, un imports neko nesalauzīs." },
    ],
  },
  {
    club: "python-pirmie-soli", author: "lapu_lauma", daysAgo: 24, tags: ["jautājums", "palīdzība"],
    title: "while cikls neapstājas",
    body: "Rakstu minēšanas spēli, bet cikls turpinās arī pēc pareizās atbildes.",
    answers: [
      { a: "bugu_mednieks", t: "Visticamāk salīdzini str ar int. `\"7\" == 7` ir False. Pārvērt minējumu ar int()." },
    ],
  },
  {
    club: "python-pirmie-soli", author: "json_jete", daysAgo: 29, tags: ["resursi"],
    title: "Python uz telefona",
    body: "Ja nav datora pie rokas, ar ko var palaist Python telefonā?",
    answers: [],
  },

  // Discord botu darbnīca
  {
    club: "discord-botu-darbnica", author: "python_pupa", daysAgo: 1, tags: ["jautājums", "palīdzība"],
    title: "Bots ir tiešsaistē, bet neatbild uz komandām",
    body: "discord.py bots ieslēdzas, bet uz !ping neko nesaka. Kods no pamācības.",
    answers: [
      { a: "bitu_bruno", t: "Ieslēdz message content intent: kodā `intents.message_content = True` un Developer Portal sadaļā Bot." },
      { a: "botu_baiba", t: "Vēl labāk pārej uz slash komandām. Tām šis intents nav vajadzīgs." },
      { a: "python_pupa", t: "Intents bija izslēgts portālā. Tagad atbild pong.", re: 0 },
    ],
  },
  {
    club: "discord-botu-darbnica", author: "hakatona_helmuts", daysAgo: 3, tags: ["jautājums"],
    title: "Kur turēt bota tokenu?",
    body: "Draugs ielika tokenu GitHub un pēc stundas bots sūtīja spamu. Kā pareizi?",
    answers: [
      { a: "midnight_merge", t: ".env failā, un pašu .env ieraksti .gitignore. Kodā nolasi ar `os.getenv`." },
      { a: "bitu_bruno", t: "Ja tokens jau bija publisks, Developer Portal spied Reset Token. Vecais vairs nestrādās." },
      { a: "json_jete", t: "GitHub pats skenē tokenus un dažreiz Discord tos atslēdz automātiski. Bet uz to nepaļaujies." },
    ],
  },
  {
    club: "discord-botu-darbnica", author: "debug_dainis", daysAgo: 6, tags: ["jautājums"],
    title: "Kur bez maksas hostēt botu?",
    body: "Negribu, lai dators ir ieslēgts visu nakti.",
    answers: [
      { a: "homelab_hugo", t: "Raspberry Pi mājās. Vienreiz nopērc, tērē 3 W." },
      { a: "bitu_bruno", t: "Oracle Cloud bezmaksas VM pietiek. Reģistrācijai vajag karti, bet naudu nenoņem." },
      { a: "midnight_merge", t: "Ja tev ir vecs klēpjdators, tas der tikpat labi. Uzliec Linux un systemd servisu." },
    ],
  },
  {
    club: "discord-botu-darbnica", author: "botu_baiba", daysAgo: 8, tags: ["projekts"],
    title: "Nu skaitītājs: bots, kas skaita \"nu\"",
    body: "Bots kursa serverī skaita, cik reizes katrs uzraksta \"nu\". Piektdienās paziņo uzvarētāju. Kods projektos.",
    answers: [
      { a: "regex_rihards", t: "Vai \"nu nu\" skaitās kā divi?" },
      { a: "botu_baiba", t: "Jā. Regex `\\bnu\\b` ar IGNORECASE.", re: 0 },
      { a: "hakatona_helmuts", t: "Uzvarētājs mūsu kursā ir skolotājs." },
    ],
  },
  {
    club: "discord-botu-darbnica", author: "konsoles_kate", daysAgo: 10, tags: ["jautājums"],
    title: "discord.js vai discord.py?",
    body: "Protu mazliet abas valodas. Ar ko vieglāk sākt botu?",
    answers: [
      { a: "bitu_bruno", t: "Ja Python zini labāk, discord.py. Bibliotēkas spēj vienu un to pašu." },
      { a: "midnight_merge", t: "discord.js dokumentācijā ir vairāk piemēru. Un discordjs.guide ir pamācība iesācējiem." },
    ],
  },
  {
    club: "discord-botu-darbnica", author: "ping_pongs", daysAgo: 13, tags: ["palīdzība"],
    title: "Slash komandas neparādās serverī",
    body: "Reģistrēju /laiks, bet serverī to neredz arī pēc stundas.",
    answers: [
      { a: "botu_baiba", t: "discord.py komandas pašas neparādās, vajag `await bot.tree.sync()`. Testam sinhronizē tās konkrētam serverim ar guild ID, tad redzi uzreiz." },
      { a: "bitu_bruno", t: "Un bota ielūguma saitē jābūt arī applications.commands." },
    ],
  },
];
