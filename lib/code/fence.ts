// Koda bloki ziņās: ```valoda ... ``` sadalīšana, ielīmēta koda atpazīšana un valodas minēšana.
// Tīras funkcijas bez DOM, tās izmanto gan čats, gan forums, gan vienību testi.

export type Segment =
  | { type: "text"; text: string }
  | { type: "code"; lang: string | null; code: string };

const FENCE = "```";
const LANG_PATTERN = /^[a-z0-9+#-]{1,20}$/i;
const SINGLE_LINE_FENCE = /^\s*```([^`]+)```\s*$/;
const MIN_CODE_LINES = 2;
const MIN_CODE_LINE_SHARE = 0.5;

function cleanLang(info: string): string | null {
  const lang = info.trim();
  return LANG_PATTERN.test(lang) ? lang.toLowerCase() : null;
}

function isClosingFence(line: string) {
  return line.trim() === FENCE;
}

function pushText(segments: Segment[], lines: string[]) {
  const text = lines.join("\n").replace(/^\n+|\n+$/g, "");
  if (text.trim() === "") return segments;
  return [...segments, { type: "text" as const, text }];
}

// Rindas sākums ``` atver bloku. Nederīgs valodas nosaukums paliek koda pirmajā rindā, lai teksts nepazūd.
function openFence(line: string): { lang: string | null; firstLine: string | null } {
  const info = line.trim().slice(FENCE.length).trim();
  if (info === "") return { lang: null, firstLine: null };
  const lang = cleanLang(info);
  return lang ? { lang, firstLine: null } : { lang: null, firstLine: info };
}

export function splitFences(body: string): Segment[] {
  const lines = body.replace(/\r\n?/g, "\n").split("\n");
  let segments: Segment[] = [];
  let textLines: string[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const single = SINGLE_LINE_FENCE.exec(line);
    if (single) {
      segments = pushText(segments, textLines);
      segments = [...segments, { type: "code", lang: null, code: single[1].trim() }];
      textLines = [];
      i += 1;
      continue;
    }
    if (!line.trimStart().startsWith(FENCE)) {
      textLines = [...textLines, line];
      i += 1;
      continue;
    }
    segments = pushText(segments, textLines);
    textLines = [];
    const { lang, firstLine } = openFence(line);
    const codeLines: string[] = firstLine === null ? [] : [firstLine];
    i += 1;
    while (i < lines.length && !isClosingFence(lines[i])) {
      codeLines.push(lines[i]);
      i += 1;
    }
    segments = [...segments, { type: "code", lang, code: codeLines.join("\n") }];
    i += 1; // izlaiž aizverošo ``` (vai iziet ārpus masīva, ja bloks nav aizvērts)
  }
  return pushText(segments, textLines);
}

// Katra rinda, kas izskatās pēc koda. Latviešu teikumi šīs pazīmes nesatur.
const CODE_LINE_SIGNALS: RegExp[] = [
  /[;{}]\s*$/, // beidzas ar ; { }
  /^\s*[{}\])]+[;,]?\s*$/, // tikai iekavas
  /^(\t| {2,})\S/, // atkāpe
  /^\s*(def|class|function|const|let|var|import|export|return|from|async|await|public|private|protected|static|package|using|namespace|struct|elif|else|try|except|finally|raise|lambda|echo|print|printf|console\.\w+)\b/,
  /^\s*(if|for|while|switch|catch)\s*\(/,
  /^\s*(if|for|while|with)\s.+:\s*$/,
  /^\s*(SELECT|FROM|WHERE|INSERT|UPDATE|DELETE|CREATE|ALTER|DROP|JOIN|LEFT JOIN|GROUP BY|ORDER BY|VALUES|SET|LIMIT)\b/,
  /^\s*<\/?[a-z][a-z0-9-]*(\s[^>]*)?\/?>/i, // HTML birka
  /^\s*<\?php/,
  /^\s*(#include|#define|#!\/)/,
  /^\s*(\/\/|\/\*|\*\/)/, // komentārs
  /=>|===|!==|==|!=|&&|\|\||::|->|\+=|-=/,
  /^\s*[\w$.[\]]+\s*=\s*\S/, // piešķiršana
  /^\s*[\w-]+\s*:\s*[^;]+;\s*$/, // CSS īpašība
  /^\s*[\w$.]+\([^)]*\)\s*;?\s*$/, // funkcijas izsaukums
];

function isCodeLine(line: string) {
  return CODE_LINE_SIGNALS.some((re) => re.test(line));
}

export function looksLikeCode(text: string): boolean {
  if (text.includes(FENCE)) return false;
  const lines = text.replace(/\r\n?/g, "\n").split("\n").filter((l) => l.trim() !== "");
  if (lines.length < MIN_CODE_LINES) return false;
  const codeLines = lines.filter(isCodeLine).length;
  return codeLines / lines.length >= MIN_CODE_LINE_SHARE;
}

// Secība ir svarīga: specifiskākās valodas pirms vispārīgākām (cpp pirms c, typescript pirms javascript).
const LANGUAGE_RULES: Array<{ lang: string; test: (code: string) => boolean }> = [
  { lang: "php", test: (c) => /<\?php|\$this->/.test(c) },
  { lang: "json", test: isJson },
  { lang: "html", test: (c) => /^\s*<(!doctype|[a-z][a-z0-9-]*)[\s>/]/i.test(c) },
  {
    lang: "python",
    test: (c) =>
      /^\s*(def|class)\s+\w+[^\n{;]*:\s*$/m.test(c) ||
      /^\s*from\s+[\w.]+\s+import\s+/m.test(c) ||
      /^\s*import\s+[\w.]+(\s+as\s+\w+)?\s*$/m.test(c) ||
      /^\s*(elif|except)\b|\bself\.|^\s*print\([^;]*\)\s*$/m.test(c),
  },
  {
    lang: "sql",
    test: (c) => /^\s*(select|insert|update|delete|create|alter|drop|with)\b[\s\S]*\b(from|into|set|table|where|values|as)\b/i.test(c),
  },
  { lang: "csharp", test: (c) => /\busing\s+System\b|\bConsole\.Write|\bnamespace\s+[\w.]+|static\s+void\s+Main\s*\(/.test(c) },
  { lang: "java", test: (c) => /System\.out\.print|\bimport\s+java\.|public\s+static\s+void\s+main\s*\(\s*String/.test(c) },
  { lang: "cpp", test: (c) => /#include\s*<(iostream|vector|string|map|algorithm|bits\/)|\bstd::|\bcout\s*<<|\bcin\s*>>/.test(c) },
  { lang: "c", test: (c) => /#include\s*<\w+\.h>|\bprintf\s*\(|\bint\s+main\s*\(/.test(c) },
  {
    lang: "typescript",
    test: (c) =>
      /\b(interface|type)\s+[A-Z]\w*\s*(<[^>]*>)?\s*[={]/.test(c) ||
      /[\w)]\s*:\s*(string|number|boolean|any|void|unknown|never)(\[\])?\s*[,)=;{]/.test(c) ||
      /\bas\s+const\b/.test(c),
  },
  {
    lang: "javascript",
    test: (c) => /\b(const|let|var)\s+[\w$]+\s*=|\bfunction\b|=>|console\.log|document\.|require\(|\bexport\s+default\b/.test(c),
  },
  { lang: "css", test: (c) => /[^{};=()]*\{\s*[\w-]+\s*:\s*[^;{}]+;?/.test(c) && !/\bfunction\b|=>/.test(c) },
  {
    lang: "bash",
    test: (c) =>
      /^#!\/(usr\/)?bin\/(env\s+)?(ba)?sh/.test(c) ||
      /^\s*(\$\s+)?(npm|npx|pnpm|yarn|cd|ls|git|sudo|apt|brew|mkdir|rm|cp|mv|curl|wget|pip3?|chmod|export)\s/m.test(c) ||
      /^\s*(fi|done|esac)\s*$/m.test(c),
  },
];

function isJson(code: string) {
  const trimmed = code.trim();
  if (!/^[[{]/.test(trimmed)) return false;
  try {
    JSON.parse(trimmed);
    return true;
  } catch {
    return false; // nav derīgs JSON, tātad citas valodas pārbaude
  }
}

export function detectLanguage(code: string): string | null {
  return LANGUAGE_RULES.find((rule) => rule.test(code))?.lang ?? null;
}

export function wrapAsFence(text: string): string {
  const lang = detectLanguage(text);
  return `${FENCE}${lang ?? ""}\n${text.trimEnd()}\n${FENCE}`;
}

// Kursors ir neaizvērtā ``` blokā, tad Enter ieliek jaunu rindu, nevis sūta.
// Rinda ar kursoru: atverošs ``` arī skaitās kā bloks, aizverošs ``` bloku aizver.
export function isInsideOpenFence(text: string, caret: number): boolean {
  const lines = text.slice(0, caret).replace(/\r\n?/g, "\n").split("\n");
  const isFence = (line: string) => line.trimStart().startsWith(FENCE) && !SINGLE_LINE_FENCE.test(line);
  const open = lines.slice(0, -1).filter(isFence).length % 2 === 1;
  const current = lines[lines.length - 1];
  if (!isFence(current)) return open;
  return !open;
}
