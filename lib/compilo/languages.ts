// Vaibo Compilo valodas un sākuma piemēri (BACKLOG 31). C un C++ kompilē Clang pārlūkā (lib/compilo/runner-clang.ts).

export const RUN_TIMEOUT_MS = 10_000;
export const MAX_CODE_CHARS = 100_000;
export const MAX_STDIN_CHARS = 10_000;

export type LanguageId = "html" | "javascript" | "python" | "php" | "c" | "cpp" | "sql";

export type Language = {
  id: LanguageId;
  name: string;
  file: string;
  highlight: string;
  ready: boolean;
  example: string;
};

export const LANGUAGES: readonly Language[] = [
  {
    id: "html",
    name: "HTML, CSS, JS",
    file: "index.html",
    highlight: "html",
    ready: true,
    example: `<!doctype html>
<html lang="lv">
<head>
  <style>
    body { font-family: system-ui; background: #15172b; color: #f4f5fb; display: grid; place-items: center; height: 90vh; }
    button { font: inherit; padding: 12px 20px; border: 0; border-radius: 12px; background: #ffcb3d; }
  </style>
</head>
<body>
  <h1 id="virsraksts">Spied pogu</h1>
  <button id="poga">Spied</button>
  <script>
    let reizes = 0;
    document.getElementById("poga").addEventListener("click", () => {
      reizes++;
      document.getElementById("virsraksts").textContent = "Nospiests " + reizes + " reizes";
      console.log("klikšķis", reizes);
    });
  </script>
</body>
</html>
`,
  },
  {
    id: "javascript",
    name: "JavaScript",
    file: "main.js",
    highlight: "javascript",
    ready: true,
    example: `// prompt() nolasa nākamo rindu no ievades lauka
const vards = prompt() ?? "draugs";
console.log("Sveiks, " + vards + "!");

const skaitli = [3, 1, 4, 1, 5, 9];
const summa = skaitli.reduce((a, b) => a + b, 0);
console.log("Summa:", summa);
`,
  },
  {
    id: "python",
    name: "Python",
    file: "main.py",
    highlight: "python",
    ready: true,
    example: `# input() nolasa nākamo rindu no ievades lauka
vards = input("Kā tevi sauc? ")
print(f"Sveiks, {vards}!")

kvadrati = [n * n for n in range(1, 6)]
print("Kvadrāti:", kvadrati)
`,
  },
  {
    id: "php",
    name: "PHP",
    file: "index.php",
    highlight: "php",
    ready: true,
    example: `<?php
// fgets(STDIN) nolasa nākamo rindu no ievades lauka
$vards = trim(fgets(STDIN) ?: "draugs");
echo "Sveiks, $vards!\\n";

$skaitli = [3, 1, 4, 1, 5];
echo "Lielākais: " . max($skaitli) . "\\n";
`,
  },
  {
    id: "c",
    name: "C",
    file: "main.c",
    highlight: "c",
    ready: true,
    example: `#include <stdio.h>

int main(void) {
    // scanf nolasa vienu vārdu no ievades lauka
    char vards[64] = "draugs";
    scanf("%63s", vards);
    printf("Sveiks, %s!\\n", vards);

    int summa = 0;
    for (int i = 1; i <= 10; i++) summa += i;
    printf("1 + 2 + ... + 10 = %d\\n", summa);
    return 0;
}
`,
  },
  {
    id: "cpp",
    name: "C++",
    file: "main.cpp",
    highlight: "cpp",
    ready: true,
    example: `#include <iostream>
#include <string>
#include <vector>

int main() {
    // std::cin nolasa vienu vārdu no ievades lauka
    std::string vards = "draugs";
    std::cin >> vards;
    std::cout << "Sveiks, " << vards << "!" << std::endl;

    std::vector<int> skaitli = {3, 1, 4, 1, 5};
    int lielakais = 0;
    for (int n : skaitli) if (n > lielakais) lielakais = n;
    std::cout << "Lielākais: " << lielakais << std::endl;
    return 0;
}
`,
  },
  {
    id: "sql",
    name: "SQL",
    file: "query.sql",
    highlight: "sql",
    ready: true,
    example: `-- PostgreSQL datubāze glabājas tavā pārlūkā, ar kontu arī mākonī. Tabulas paliek pēc pārlādes.
create table if not exists klases (
  id serial primary key,
  nosaukums text not null unique
);

create table if not exists skoleni (
  id serial primary key,
  vards text not null,
  klase_id int not null references klases(id)
);

insert into klases (nosaukums) values ('2.P') on conflict do nothing;
insert into skoleni (vards, klase_id)
select 'Vaibiņš', id from klases where nosaukums = '2.P';

select s.vards, k.nosaukums as klase
from skoleni s join klases k on k.id = s.klase_id;
`,
  },
];

export function findLanguage(id: string | null | undefined): Language | null {
  return LANGUAGES.find((l) => l.id === id) ?? null;
}

// Čata koda bloka valoda uz Compilo valodu ("py" un "python" ir viens un tas pats).
const ALIASES: Record<string, LanguageId> = {
  html: "html",
  htm: "html",
  js: "javascript",
  javascript: "javascript",
  mjs: "javascript",
  py: "python",
  python: "python",
  python3: "python",
  php: "php",
  c: "c",
  cpp: "cpp",
  "c++": "cpp",
  cc: "cpp",
  sql: "sql",
  postgres: "sql",
  postgresql: "sql",
  psql: "sql",
};

export function languageFromFence(lang: string | null | undefined): LanguageId | null {
  if (!lang) return null;
  return ALIASES[lang.trim().toLowerCase()] ?? null;
}

// HTML priekšskatījums: CSP pirmajā rindā aizliedz tīklu, konsole tiek nosūtīta vecākam.
export const PREVIEW_CSP =
  "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data: blob:; font-src data:; media-src data: blob:";

const PREVIEW_CONSOLE = `<script>(()=>{const s=(k)=>(...a)=>{try{parent.postMessage({compiloPreview:true,stream:k==="error"||k==="warn"?"stderr":"stdout",text:a.map(v=>typeof v==="string"?v:(()=>{try{return JSON.stringify(v)}catch{return String(v)}})()).join(" ")+"\\n"},"*")}catch{}};for(const k of["log","info","warn","error"])console[k]=s(k);addEventListener("error",e=>s("error")("Kļūda "+e.lineno+". rindā: "+e.message));})();</script>`;

export function previewDocument(userHtml: string): string {
  return `<!doctype html><meta http-equiv="Content-Security-Policy" content="${PREVIEW_CSP}">${PREVIEW_CONSOLE}${userHtml}`;
}
