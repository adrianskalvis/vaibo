// Grupas, pasākumi, projekti, balvas. VTDT Web jau ir seed.sql, to tikai papildina.
import type { Interest } from "./data-users";

export type ClubColor = "zale" | "kirsis" | "saule" | "debess" | "plume";

export type DemoClub = {
  slug: string;
  name: string;
  description: string;
  visibility: "public" | "private";
  color: ClubColor;
  interests: Interest[];
  // pirmais ir veidotājs, visi admins saraksta biedri ir administratori
  admins: string[];
  members: string[];
  isBase?: boolean;
};

export const DEMO_CLUBS: readonly DemoClub[] = [
  {
    slug: "vtdt-web", name: "VTDT Web", isBase: true, visibility: "public", color: "debess", interests: ["web"],
    description: "Web izstrāde tehnikumā: HTML, CSS, JS un pirmās lapas.",
    admins: ["pikselu_paula", "css_cirka"],
    members: ["kafijas_kods", "cache_kristaps", "git_gatis", "lapu_lauma", "frontend_fricis", "typescript_tija", "dark_mode_dace",
      "json_jete", "konsoles_kate", "midnight_merge", "komits_kaspars", "sql_selga", "tumsais_rezims", "hakatona_helmuts",
      "adrians-demo", "regex_rihards", "stack_toms", "kods_un_kakis", "sintakses_sandis", "vim_viktorija"],
  },
  {
    slug: "python-pirmie-soli", name: "Python pirmie soļi", visibility: "public", color: "zale", interests: ["python"],
    description: "Python no nulles. Jautā jebko, te neviens nesmejas.",
    admins: ["stack_toms", "sintakses_sandis"],
    members: ["python_pupa", "bugu_mednieks", "regex_rihards", "tabs_nevis_spaces", "debug_dainis", "kods_un_kakis", "json_jete",
      "sql_selga", "bitu_bruno", "linux_liene", "homelab_hugo", "komits_kaspars", "botu_baiba", "adrians-demo", "nulle_viens",
      "ping_pongs", "lapu_lauma", "konsoles_kate"],
  },
  {
    slug: "discord-botu-darbnica", name: "Discord botu darbnīca", visibility: "public", color: "plume", interests: ["boti", "python"],
    description: "Taisām Discord botus ar discord.py un discord.js.",
    admins: ["bitu_bruno", "botu_baiba", "midnight_merge"],
    members: ["bugu_mednieks", "hakatona_helmuts", "ping_pongs", "python_pupa", "adrians-demo", "debug_dainis", "json_jete",
      "stack_toms", "kafijas_kods", "regex_rihards", "tabs_nevis_spaces", "konsoles_kate", "typescript_tija"],
  },
  {
    slug: "game-jam-lv", name: "Game Jam LV", visibility: "public", color: "kirsis", interests: ["speles"],
    description: "Spēļu džemi, Godot un pikseļu grafika. Uztaisi spēli 48 stundās.",
    admins: ["godot_gundega", "spritu_peteris"],
    members: ["pikselu_paula", "tumsais_rezims", "ram_ralfs", "konsoles_kate", "frontend_fricis", "nulle_viens", "kafijas_kods",
      "hakatona_helmuts", "dark_mode_dace", "bugu_mednieks", "python_pupa", "adrians-demo", "cache_kristaps", "midnight_merge"],
  },
  {
    slug: "linux-homelab", name: "Linux un homelab", visibility: "public", color: "saule", interests: ["dzelzi"],
    description: "Linux, serveri mājās un tīkli. Atnes savu Raspberry Pi.",
    admins: ["homelab_hugo", "linux_liene"],
    members: ["servera_sargs", "raspi_rolands", "vim_viktorija", "nulle_viens", "ping_pongs", "wifi_vilnis", "git_gatis",
      "debug_dainis", "arduino_arturs", "ram_ralfs", "adrians-demo"],
  },
  {
    slug: "dp2-1-kurss", name: "DP2-1 kurss", visibility: "private", color: "debess", interests: ["web", "python"],
    description: "Mūsu kursa grupa: mājasdarbi, eksāmeni un kas notiek rīt.",
    admins: ["komits_kaspars", "sql_selga"],
    members: ["python_pupa", "lapu_lauma", "konsoles_kate", "kods_un_kakis", "tabs_nevis_spaces", "dark_mode_dace", "cache_kristaps",
      "git_gatis", "midnight_merge", "ram_ralfs", "wifi_vilnis", "json_jete", "frontend_fricis", "regex_rihards", "debug_dainis",
      "nulle_viens", "spritu_peteris", "adrians-demo", "sintakses_sandis", "bugu_mednieks", "ping_pongs"],
  },
  {
    slug: "hakatona-komanda-bitkrasa", name: "Hakatona komanda Bitkrāsa", visibility: "private", color: "zale", interests: ["web", "boti"],
    description: "Mūsu komanda 24 h web hakatonam. Plāns, uzdevumi un kas ko dara.",
    admins: ["hakatona_helmuts"],
    members: ["frontend_fricis", "typescript_tija", "json_jete", "midnight_merge", "adrians-demo"],
  },
  {
    slug: "robotikas-pulcins", name: "Robotikas pulciņš", visibility: "private", color: "saule", interests: ["dzelzi"],
    description: "Arduino, sensori un roboti, kas brauc pa līniju. Otrdienās 214. kabinetā.",
    admins: ["arduino_arturs", "lodetajs_laris"],
    members: ["raspi_rolands", "nulle_viens", "servera_sargs", "wifi_vilnis", "ping_pongs", "debug_dainis", "homelab_hugo", "adrians-demo"],
  },
];

export type DemoEvent = {
  club: string;
  title: string;
  description: string;
  location: string;
  daysAhead: number;
  // laiks pēc Rīgas pulksteņa
  hour: number;
  seats: number;
  registrations: number;
  // šie piesakās pirmie
  first?: string[];
  // šie piesakās pēdējie (pilnam pasākumam nonāk rindā)
  last?: string[];
};

const ROOM = "VTDT, 214. kabinets";
const HALL = "VTDT aktu zāle";
const ONLINE = "tiešsaistē Discord";

export const DEMO_EVENTS: readonly DemoEvent[] = [
  { club: "discord-botu-darbnica", title: "Discord bots vienā vakarā", location: ROOM, daysAhead: 3, hour: 17, seats: 20, registrations: 18, first: ["python_pupa"],
    description: "Uztaisām botu ar 3 komandām un palaižam to tavā serverī. Ņem līdzi klēpjdatoru." },
  { club: "python-pirmie-soli", title: "Python darbnīca: pirmais Telegram bots", location: ROOM, daysAhead: 6, hour: 16, seats: 12, registrations: 15, last: ["ping_pongs", "debug_dainis", "lapu_lauma"],
    description: "Python un python-telegram-bot. Beigās tavs bots atbild uz /start." },
  { club: "game-jam-lv", title: "Godot spēļu vakars", location: ROOM, daysAhead: 4, hour: 17, seats: 16, registrations: 9,
    description: "Spēlējam džema spēles un taisām vienu mazu līmeni kopā. Godot 4 jau uzinstalē mājās." },
  { club: "vtdt-web", title: "Git no nulles", location: ONLINE, daysAhead: 9, hour: 18, seats: 40, registrations: 14,
    description: "commit, branch, merge un pirmais pull request. 90 minūtes, viss ekrānā." },
  { club: "linux-homelab", title: "Linux instalēšanas vakars", location: ROOM, daysAhead: 10, hour: 17, seats: 12, registrations: 5,
    description: "Atnes datoru un USB zibatmiņu. Instalējam Ubuntu vai Fedora blakus Windows." },
  { club: "vtdt-web", title: "Portfolio apskate", location: ONLINE, daysAhead: 12, hour: 18, seats: 10, registrations: 6,
    description: "Parādi savu portfolio, saņem 3 konkrētus labojumus. 10 minūtes katram." },
  { club: "robotikas-pulcins", title: "Līnijsekotājs ar Arduino", location: ROOM, daysAhead: 15, hour: 16, seats: 8, registrations: 5,
    description: "Saliekam robotu, kas brauc pa melnu līniju. Detaļas ir pulciņā." },
  { club: "vtdt-web", title: "CSS Grid vienā stundā", location: ROOM, daysAhead: 17, hour: 16, seats: 18, registrations: 10,
    description: "Uztaisām lapas izkārtojumu ar Grid. Bez ietvariem, tikai CSS." },
  { club: "dp2-1-kurss", title: "SQL atkārtošana pirms eksāmena", location: ROOM, daysAhead: 8, hour: 15, seats: 25, registrations: 13,
    description: "JOIN, GROUP BY un 10 uzdevumi no pagājušā gada eksāmena." },
  { club: "linux-homelab", title: "Raspberry Pi kā mājas serveris", location: ONLINE, daysAhead: 24, hour: 18, seats: 30, registrations: 7,
    description: "Pi-hole, Docker un attālā piekļuve. Rādām uz īsta Pi." },
  { club: "vtdt-web", title: "24 h web hakatons", location: HALL, daysAhead: 33, hour: 10, seats: 40, registrations: 22,
    description: "Komandās pa 3 līdz 5. 24 stundas, viena tēma, pica naktī." },
  { club: "game-jam-lv", title: "Ziemas spēļu džems 48 h", location: HALL, daysAhead: 39, hour: 17, seats: 30, registrations: 11,
    description: "Tēmu paziņo piektdien 17:00. Svētdienā rādām spēles visiem." },
];

export type DemoShip = {
  author: string;
  club: string | null;
  title: string;
  repo: string;
  description: string;
  demoUrl?: string;
  daysAgo: number;
  approved: boolean;
};

export const DEMO_SHIPS: readonly DemoShip[] = [
  { author: "bitu_bruno", club: "discord-botu-darbnica", title: "Laikapstākļu bots", repo: "laikapstakli-bots", daysAgo: 2, approved: true,
    description: "Discord bots, kas ar /laiks parāda Rīgas laikapstākļus no LVĢMC datiem." },
  { author: "pikselu_paula", club: "vtdt-web", title: "Portfolio ar pikseļu tēmu", repo: "portfolio", daysAgo: 5, approved: true,
    description: "Mans portfolio ar 6 projektiem un pikseļu fontu.", demoUrl: "https://pikselu-paula.github.io/portfolio" },
  { author: "godot_gundega", club: "game-jam-lv", title: "Kartona raķete", repo: "kartona-rakete", daysAgo: 9, approved: true,
    description: "Platformeris Godot 4, uztaisīts rudens džemā 48 stundās." },
  { author: "homelab_hugo", club: "linux-homelab", title: "Docker compose mājas serverim", repo: "homelab-compose", daysAgo: 12, approved: true,
    description: "Compose fails ar Pi-hole, Jellyfin un Uptime Kuma, ar komentāriem latviski." },
  { author: "kafijas_kods", club: "vtdt-web", title: "Kafijas taimeris", repo: "kafijas-taimeris", daysAgo: 4, approved: true,
    description: "React lietotne, kas atgādina par pauzi ik pēc 45 minūtēm.", demoUrl: "https://kafijas-kods.github.io/kafijas-taimeris" },
  { author: "botu_baiba", club: "discord-botu-darbnica", title: "Nu skaitītājs", repo: "nu-skaititajs", daysAgo: 6, approved: true,
    description: "Bots, kas skaita vārdu \"nu\" kursa serverī un piektdien izsludina uzvarētāju." },
  { author: "stack_toms", club: "python-pirmie-soli", title: "Stundu saraksta skrāpis", repo: "stundu-saraksts", daysAgo: 14, approved: true,
    description: "Python skripts, kas nolasa stundu sarakstu un sūta izmaiņas uz Telegram." },
  { author: "arduino_arturs", club: "robotikas-pulcins", title: "Līnijsekotājs v2", repo: "linijsekotajs", daysAgo: 18, approved: true,
    description: "Arduino Nano robots ar 5 sensoriem un PID regulatoru." },
  { author: "frontend_fricis", club: "hakatona-komanda-bitkrasa", title: "Bitkrāsa: krāsu paletes ģenerators", repo: "bitkrasa", daysAgo: 3, approved: true,
    description: "Hakatona projekts: ieliec attēlu, saņem 5 krāsas un CSS mainīgos." },
  { author: "linux_liene", club: "linux-homelab", title: "Dotfiles", repo: "dotfiles", daysAgo: 21, approved: true,
    description: "Mani Arch, Hyprland un Neovim iestatījumi ar instalēšanas skriptu." },
  { author: "spritu_peteris", club: "game-jam-lv", title: "16x16 spraitu paka", repo: "spraiti-16", daysAgo: 1, approved: true,
    description: "48 bezmaksas spraiti spēļu džemiem ar CC0 licenci." },
  { author: "regex_rihards", club: "python-pirmie-soli", title: "Personas koda maskētājs", repo: "maskets", daysAgo: 25, approved: true,
    description: "Python bibliotēka, kas tekstā aizklāj personas kodus un tālruņa numurus." },
  { author: "typescript_tija", club: "vtdt-web", title: "Mājasdarbu dēlis", repo: "majasdarbi", daysAgo: 1, approved: false,
    description: "Next.js dēlis, kur kurss redz, kuri mājasdarbi ir šonedēļ." },
  { author: "raspi_rolands", club: "linux-homelab", title: "Pi temperatūras grafiks", repo: "pi-temp", daysAgo: 0, approved: false,
    description: "Skripts, kas ik minūti pieraksta Pi temperatūru un zīmē grafiku pārlūkā." },
  { author: "python_pupa", club: "python-pirmie-soli", title: "Karātavas terminālī", repo: "karatavas", daysAgo: 0, approved: false,
    description: "Mana pirmā spēle Python: karātavas ar 200 latviešu vārdiem." },
];

export type DemoPrize = { title: string; description: string; xpCost: number; stock: number; plusOnly: boolean };

export const DEMO_PRIZES: readonly DemoPrize[] = [
  { title: "Vaibo kapuce zaļa", description: "Zaļa kapuce ar uzlīmju rakstu uz piedurknes", xpCost: 1800, stock: 4, plusOnly: false },
  { title: "Mehāniskās tastatūras taustiņu komplekts", description: "PBT taustiņi, 104 gab., tumši zili", xpCost: 1200, stock: 3, plusOnly: false },
  { title: "Arduino starta komplekts", description: "Arduino Uno, maizes dēlis, 30 detaļas un vadi", xpCost: 900, stock: 5, plusOnly: false },
  { title: "Vieta Portfolio apskatē pirmajā rindā", description: "Tavu portfolio skatām pirmo, 15 minūtes", xpCost: 250, stock: 3, plusOnly: true },
];

export const DEMO_RAFFLE_PRIZE = "3 mēneši Vaibo+";
