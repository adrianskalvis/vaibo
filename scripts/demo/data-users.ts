// 40 demo lietotāji. Segvārdi ir izdomāti, ne īstu cilvēku vārdi. Dzimšanas datumu nav.
export type Interest = "web" | "speles" | "boti" | "python" | "dzelzi";
export type CoverBg = "nakts" | "zale" | "kirsis" | "saule" | "debess" | "plume" | "oglis";

export type DemoUser = {
  handle: string;
  bio: string;
  interests: Interest[];
  cover: CoverBg;
  plus: boolean;
  // XP, kas sakrāts pirms pēdējām 2 nedēļām
  pastXp: number;
};

export const DEMO_USERS: readonly DemoUser[] = [
  { handle: "adrians-demo", bio: "Demo konts Vaibo pārbaudei. Te var izklikšķināt visu.", interests: ["web", "boti"], cover: "nakts", plus: true, pastXp: 420 },
  { handle: "bitu_bruno", bio: "Taisu Discord botus. Pašlaik laikapstākļu bots, kas melo tikai mazliet.", interests: ["boti", "python"], cover: "plume", plus: false, pastXp: 610 },
  { handle: "kafijas_kods", bio: "Kods iet labāk pēc 22:00. Mācos React.", interests: ["web"], cover: "oglis", plus: true, pastXp: 880 },
  { handle: "linux_liene", bio: "Arch uz vecā ThinkPad. Jā, es to pieminēšu.", interests: ["dzelzi", "python"], cover: "saule", plus: false, pastXp: 540 },
  { handle: "pikselu_paula", bio: "Zīmēju spraitus un taisu lapas. VTDT Web kapteine.", interests: ["web", "speles"], cover: "kirsis", plus: false, pastXp: 720 },
  { handle: "sintakses_sandis", bio: "Lasu kļūdu paziņojumus, lai citiem nav jālasa.", interests: ["python", "web"], cover: "debess", plus: false, pastXp: 300 },
  { handle: "git_gatis", bio: "git push --force tikai savā zarā. Solu.", interests: ["web", "dzelzi"], cover: "nakts", plus: false, pastXp: 260 },
  { handle: "cache_kristaps", bio: "Ja lapa ielādējas lēni, es to pamanīšu.", interests: ["web"], cover: "debess", plus: false, pastXp: 190 },
  { handle: "bugu_mednieks", bio: "Atrodu blaktis citu kodā. Savā mazāk.", interests: ["python", "boti"], cover: "zale", plus: false, pastXp: 350 },
  { handle: "python_pupa", bio: "Pirmais gads tehnikumā. Python 3 mēneši.", interests: ["python"], cover: "zale", plus: false, pastXp: 90 },
  { handle: "regex_rihards", bio: "Uzrakstīju regex, kas strādā. Nezinu kāpēc.", interests: ["python", "web"], cover: "oglis", plus: false, pastXp: 410 },
  { handle: "nulle_viens", bio: "Binārais humors un C valoda.", interests: ["dzelzi"], cover: "nakts", plus: false, pastXp: 150 },
  { handle: "tumsais_rezims", bio: "Gaišais režīms ir aizliegts manā istabā.", interests: ["web", "speles"], cover: "plume", plus: true, pastXp: 670 },
  { handle: "godot_gundega", bio: "Godot 4 un pikseļu platformeri. 3 džemi aiz muguras.", interests: ["speles"], cover: "kirsis", plus: false, pastXp: 590 },
  { handle: "kods_un_kakis", bio: "Kaķis staigā pa klaviatūru. Puse komitu ir viņa.", interests: ["web", "python"], cover: "saule", plus: false, pastXp: 230 },
  { handle: "servera_sargs", bio: "Mājās 2 Raspberry Pi un viens vecs dators skapī.", interests: ["dzelzi"], cover: "oglis", plus: false, pastXp: 480 },
  { handle: "css_cirka", bio: "Centrēju div ar pirmo mēģinājumu. Dažreiz.", interests: ["web"], cover: "kirsis", plus: false, pastXp: 520 },
  { handle: "ping_pongs", bio: "Tīkli, ping un galda teniss starpbrīžos.", interests: ["dzelzi", "boti"], cover: "debess", plus: false, pastXp: 170 },
  { handle: "arduino_arturs", bio: "Lodēju sensorus. Vienu reizi sadedzināju LED.", interests: ["dzelzi"], cover: "saule", plus: false, pastXp: 330 },
  { handle: "homelab_hugo", bio: "Proxmox, Docker un pārāk daudz kabeļu.", interests: ["dzelzi", "python"], cover: "nakts", plus: false, pastXp: 650 },
  { handle: "json_jete", bio: "Taisu API un rakstu dokumentāciju, ko kāds izlasa.", interests: ["web", "python"], cover: "plume", plus: false, pastXp: 280 },
  { handle: "lapu_lauma", bio: "Pirmā lapa bija par manu suni. Tagad portfolio.", interests: ["web"], cover: "zale", plus: false, pastXp: 140 },
  { handle: "stack_toms", bio: "Atbildu forumā, kamēr kompilējas.", interests: ["python", "web"], cover: "debess", plus: false, pastXp: 760 },
  { handle: "botu_baiba", bio: "Mans bots skaita, cik reizes kursā saka \"nu\".", interests: ["boti"], cover: "plume", plus: false, pastXp: 210 },
  { handle: "raspi_rolands", bio: "Pi-hole visai ģimenei. Reklāmu mājās nav.", interests: ["dzelzi"], cover: "zale", plus: false, pastXp: 360 },
  { handle: "vim_viktorija", bio: "Zinu, kā iziet no Vim. Rādu citiem.", interests: ["dzelzi", "web"], cover: "oglis", plus: true, pastXp: 540 },
  { handle: "tabs_nevis_spaces", bio: "Strīdos par atkāpēm. Uzvaru reti.", interests: ["python"], cover: "nakts", plus: false, pastXp: 120 },
  { handle: "sql_selga", bio: "SELECT * nav atbilde. Gandrīz nekad.", interests: ["web", "python"], cover: "debess", plus: false, pastXp: 300 },
  { handle: "frontend_fricis", bio: "Tailwind un Next.js. Dizainu taisu pats.", interests: ["web"], cover: "kirsis", plus: false, pastXp: 450 },
  { handle: "midnight_merge", bio: "Merge pēc pusnakts, labojums no rīta.", interests: ["web", "boti"], cover: "nakts", plus: false, pastXp: 180 },
  { handle: "lodetajs_laris", bio: "Robotikas pulciņā kopš 9. klases.", interests: ["dzelzi"], cover: "saule", plus: false, pastXp: 270 },
  { handle: "spritu_peteris", bio: "Pixel art 16x16. Vairāk pikseļu nevajag.", interests: ["speles"], cover: "plume", plus: false, pastXp: 200 },
  { handle: "typescript_tija", bio: "any ir aizliegts vārds.", interests: ["web"], cover: "debess", plus: true, pastXp: 690 },
  { handle: "dark_mode_dace", bio: "Taisu tēmas VS Code. Viena ir 40 lejupielādes.", interests: ["web"], cover: "oglis", plus: false, pastXp: 160 },
  { handle: "komits_kaspars", bio: "Komitu ziņas rakstu pilnos teikumos.", interests: ["web", "python"], cover: "zale", plus: false, pastXp: 240 },
  { handle: "ram_ralfs", bio: "32 GB RAM un Chrome tāpat lēns.", interests: ["speles", "dzelzi"], cover: "kirsis", plus: false, pastXp: 130 },
  { handle: "hakatona_helmuts", bio: "Bijis 4 hakatonos. Gulējis 2.", interests: ["web", "boti"], cover: "saule", plus: false, pastXp: 500 },
  { handle: "konsoles_kate", bio: "console.log ir mans atkļūdotājs. Nekaunos.", interests: ["web", "speles"], cover: "plume", plus: false, pastXp: 110 },
  { handle: "debug_dainis", bio: "Breakpoint un kafija. Pārējais pats atrisināsies.", interests: ["python", "dzelzi"], cover: "debess", plus: false, pastXp: 220 },
  { handle: "wifi_vilnis", bio: "Uzstādu rūterus radiem. Par samaksu ēdu kūku.", interests: ["dzelzi"], cover: "zale", plus: false, pastXp: 100 },
];

// Uzlīmes, ko drīkst dot kā sākuma kolekciju. Plus uzlīmes tikai Vaibo+ lietotājiem.
export const COMMON_STICKERS = ["zibens", "figuriekavas", "kafija", "blakts", "404", "terminalis", "kaktuss", "disketes", "austinas"] as const;
export const PLUS_STICKERS = ["pikselu-sirds", "rakete"] as const;
