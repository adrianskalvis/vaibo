// Ziņas teksta noformējums rindā: `kods`, **treknraksts**, saites un @pieminēšana.
// Tīra funkcija bez DOM. Rezultātu React renderē kā mezglus, HTML netiek ievietots.

export type InlineNode =
  | { type: "text"; text: string }
  | { type: "code"; text: string }
  | { type: "bold"; children: InlineNode[] }
  | { type: "link"; href: string; text: string }
  | { type: "mention"; username: string };

// Visi noteikumi ar karogu g: meklēšana sākas no lastIndex, tāpēc teksts netiek skatīts no sākuma katru reizi.
const INLINE_CODE = /`([^`\n]+)`/g;
// Treknraksts līdz 300 zīmēm. Neaizvērts ** citādi liek skatīt līdz rindas beigām katrā vietā.
const BOLD = /\*\*(?=\S)([^\n]{0,300}?\S)\*\*/g;
// Saite beidzas pirms atstarpes un pirms beigu pieturzīmēm vai zvaigznītēm, kas parasti ir teikuma vai treknraksta daļa.
const URL_PATTERN = /https?:\/\/[^\s<>"'`]*[^\s<>"'`.,;:!?)\]}*]/gi;
// Segvārds pēc `profiles_username_format`: a-z, 0-9, _ . - un 2 līdz 32 zīmes. Pirms @ nedrīkst būt burts (e-pasts).
// Bez karoga i: ar to u režīmā der arī ſ un Kelvina K, un saite ved uz neesošu profilu.
const MENTION = /(?<![\p{L}\p{N}_.@/-])@([A-Za-z0-9_][A-Za-z0-9_.-]{0,30}[A-Za-z0-9_])(?![A-Za-z0-9_-])/gu;
// Neredzamas formatēšanas zīmes (arī bidi U+202E) saitē var apgriezt redzamo adresi.
const FORMAT_CHARS = /\p{Cf}/u;
const NON_ASCII = /[^\x20-\x7e]/;

type Built = { node: InlineNode; skip: number };
type Rule = { re: RegExp; build: (m: RegExpExecArray) => Built };

function safeHref(raw: string): string | null {
  if (FORMAT_CHARS.test(raw)) return null;
  try {
    const url = new URL(raw);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null; // nederīga adrese paliek parasts teksts
  }
}

// Adrese ar ne-ASCII resursdatoru (kirilicas "а" vietā "a") rāda punycode formu, lai redzams, kurp tā ved.
function linkText(raw: string, href: string): string {
  const rawHost = raw.split("/")[2] ?? "";
  return NON_ASCII.test(rawHost) ? href : raw;
}

function linkNode(raw: string): InlineNode {
  const href = safeHref(raw);
  return href ? { type: "link", href, text: linkText(raw, href) } : { type: "text", text: raw };
}

const RULES: Rule[] = [
  { re: INLINE_CODE, build: (m) => ({ node: { type: "code", text: m[1] }, skip: 0 }) },
  { re: URL_PATTERN, build: (m) => ({ node: linkNode(m[0]), skip: 0 }) },
  { re: BOLD, build: (m) => ({ node: { type: "bold", children: parseInline(m[1], false) }, skip: 0 }) },
  { re: MENTION, build: (m) => ({ node: { type: "mention", username: m[1].toLowerCase() }, skip: 0 }) },
];

function pushText(nodes: InlineNode[], text: string): InlineNode[] {
  if (text === "") return nodes;
  const last = nodes[nodes.length - 1];
  if (last?.type === "text") return [...nodes.slice(0, -1), { type: "text", text: last.text + text }];
  return [...nodes, { type: "text", text }];
}

type Found = { rule: Rule; match: RegExpExecArray };

// Pirmā noteikuma atbilstība no vietas `from`. Regex kopija, lai lastIndex netiek dalīts starp izsaukumiem.
function matchFrom(rule: Rule, text: string, from: number): Found | null {
  const re = new RegExp(rule.re.source, rule.re.flags);
  re.lastIndex = from;
  const match = re.exec(text);
  return match ? { rule, match } : null;
}

// allowBold=false treknraksta iekšienei, lai ** netiek ligzdoti.
// Katra noteikuma nākamā atbilstība tiek glabāta un meklēta no jauna tikai tad, kad kursors to ir pārgājis.
// Tā katrs noteikums tekstu izskata apmēram vienreiz, nevis pēc katra atrastā mezgla.
export function parseInline(text: string, allowBold = true): InlineNode[] {
  const rules = allowBold ? RULES : RULES.filter((r) => r.re !== BOLD);
  let pending = rules.map((rule) => matchFrom(rule, text, 0));
  let nodes: InlineNode[] = [];
  let pos = 0;
  for (;;) {
    // Agrākā atbilstība. Vienā vietā uzvar noteikums, kas sarakstā ir augstāk (kods pirms saites).
    const best = pending.reduce<Found | null>((a, f) => (f && (!a || f.match.index < a.match.index) ? f : a), null);
    if (!best) break;
    const { node, skip } = best.rule.build(best.match);
    nodes = pushText(nodes, text.slice(pos, best.match.index + skip));
    nodes = node.type === "text" ? pushText(nodes, node.text) : [...nodes, node];
    pos = best.match.index + best.match[0].length;
    // Bez atbilstības agrāk nozīmē bez atbilstības arī tālāk. Pārgātās un uzvarējušo meklē no pos.
    pending = pending.map((f, i) => (f === null ? null : f !== best && f.match.index >= pos ? f : matchFrom(rules[i], text, pos)));
  }
  return pushText(nodes, text.slice(pos));
}
