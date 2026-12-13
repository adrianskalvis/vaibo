// highlight.js kodols ar 13 valodām. CodeBlock to ielādē ar dynamic import, tāpēc tas nav galvenajā pakotnē.
import hljs from "highlight.js/lib/core";
import bash from "highlight.js/lib/languages/bash";
import c from "highlight.js/lib/languages/c";
import cpp from "highlight.js/lib/languages/cpp";
import csharp from "highlight.js/lib/languages/csharp";
import css from "highlight.js/lib/languages/css";
import java from "highlight.js/lib/languages/java";
import javascript from "highlight.js/lib/languages/javascript";
import json from "highlight.js/lib/languages/json";
import php from "highlight.js/lib/languages/php";
import python from "highlight.js/lib/languages/python";
import sql from "highlight.js/lib/languages/sql";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import { detectLanguage } from "./fence";

const LANGUAGES = { bash, c, cpp, csharp, css, java, javascript, json, php, python, sql, typescript, xml };

// Aizstājvārdi (js, ts, py, html, sh, c++, cs) nāk līdzi valodu definīcijām.
for (const [name, definition] of Object.entries(LANGUAGES)) hljs.registerLanguage(name, definition);

// Atgriež HTML ar <span class="hljs-*">. hljs pats aizvieto < > & " ', tāpēc rezultātu drīkst ielikt kā HTML.
// null nozīmē: valoda nav zināma, rādām parastu tekstu.
// "text" (failu skatītājs, punkts 27): parasts teksts bez valodas minēšanas.
export function highlightCode(code: string, lang: string | null): string | null {
  if (lang === "text") return null;
  const name = lang && hljs.getLanguage(lang) ? lang : detectLanguage(code);
  if (!name || !hljs.getLanguage(name)) return null;
  return unwrapInsideWords(hljs.highlight(code, { language: name, ignoreIllegals: true }).value);
}

// hljs vārda robežu `\b` nosaka tikai pēc ASCII burtiem, tāpēc "mēģinājumi" daļa "in" kļūst par atslēgvārdu.
// Span, kam tieši blakus ir burts vai cipars (arī ā, ē, ģ), ir vārda daļa: to noņem, teksts paliek.
const WORD_CHAR = String.raw`[\p{L}\p{N}_]`;
const SPAN_AFTER_LETTER = new RegExp(String.raw`(${WORD_CHAR})<span class="hljs-[\w-]+">([^<]*)</span>`, "gu");
const SPAN_BEFORE_LETTER = new RegExp(String.raw`<span class="hljs-[\w-]+">([^<]*)</span>(?=${WORD_CHAR})`, "gu");

export function unwrapInsideWords(html: string): string {
  return html.replace(SPAN_AFTER_LETTER, "$1$2").replace(SPAN_BEFORE_LETTER, "$1");
}
