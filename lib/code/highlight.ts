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
export function highlightCode(code: string, lang: string | null): string | null {
  const name = lang && hljs.getLanguage(lang) ? lang : detectLanguage(code);
  if (!name || !hljs.getLanguage(name)) return null;
  return hljs.highlight(code, { language: name, ignoreIllegals: true }).value;
}
