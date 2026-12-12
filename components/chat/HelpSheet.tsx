"use client";

// /help panelis: komandas un noformējums. Redz tikai tas, kurš to atvēra, ziņa netiek sūtīta.
import { Sheet } from "@/components/ui/Sheet";
import { RichText } from "@/components/code/RichText";
import { CHAT_COMMANDS, type ChatCommand } from "@/lib/chat/commands";

interface FormatRow {
  title: string;
  syntax: string;
  // Piemērs, ko renderē tas pats RichText, kas ziņas. Bez piemēra rāda paskaidrojumu.
  example?: string;
  note?: string;
}

const FORMAT_ROWS: FormatRow[] = [
  { title: "Koda bloks", syntax: "```python\nprint(\"sveiki\")\n```", note: "Valodu raksti aiz pirmajām trim atpakaļpēdiņām. Poga ar figūriekavām ieliek tukšu bloku." },
  { title: "Kods rindā", syntax: "`npm run dev`", example: "`npm run dev`" },
  { title: "Treknraksts", syntax: "**svarīgi**", example: "**svarīgi**" },
  { title: "Saite", syntax: "https://github.com", example: "https://github.com", note: "Adrese pati kļūst par saiti." },
  { title: "Pieminēšana", syntax: "@segvārds", note: "Vārds kļūst par saiti uz profilu." },
  { title: "Emoji", syntax: ":uguns:", note: "Raksti : un nosaukumu, izvēlies no saraksta." },
  { title: "GIF", syntax: "/gif", note: "Vai spied GIF pogu pie lauka." },
  { title: "Fails", syntax: "/fails", note: "Līdz 10 MB. Vari arī ievilkt vai ielīmēt." },
];

// Aizstājvārds bez garumzīmēm ("paligs") strādā, bet sarakstā rāda tikai "palīgs".
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "");
function shownAliases(c: ChatCommand): string[] {
  const all = [c.name, ...c.aliases];
  return c.aliases.filter((a) => !all.some((b) => b !== a && fold(b) === a));
}

export function HelpSheet({ open, onClose, inChat = true }: { open: boolean; onClose: () => void; inChat?: boolean }) {
  return (
    <Sheet open={open} onClose={onClose} title="Komandas un noformējums">
      <p className="mb-4 text-sm text-muted">Šo redzi tikai tu.</p>
      <section aria-labelledby="help-commands" className="mb-6">
        <h3 id="help-commands" className="mb-2 font-display text-lg font-bold">
          Komandas
        </h3>
        {!inChat && <p className="mb-2 text-sm text-muted">Komandas strādā tikai čatā.</p>}
        <ul className="divide-y divide-line">
          {CHAT_COMMANDS.map((c) => (
            <li key={c.id} className="flex flex-wrap items-baseline gap-x-3 py-2 text-sm">
              <code className="font-mono font-semibold">
                /{c.name}
                {c.arg && <span className="font-normal text-muted"> {c.arg}</span>}
              </code>
              {shownAliases(c).length > 0 && <span className="font-mono text-xs text-muted">{shownAliases(c).map((a) => `/${a}`).join(" ")}</span>}
              <span className="w-full text-muted sm:ml-auto sm:w-auto">{c.description}</span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="help-format">
        <h3 id="help-format" className="mb-2 font-display text-lg font-bold">
          Noformējums
        </h3>
        <ul className="divide-y divide-line">
          {FORMAT_ROWS.map((row) => (
            <li key={row.title} className="grid gap-1 py-2 text-sm sm:grid-cols-[8rem_1fr]">
              <span className="font-semibold">{row.title}</span>
              <div className="min-w-0 space-y-1">
                <pre className="overflow-x-auto rounded-[8px] bg-raised px-2 py-1 font-mono text-[13px] whitespace-pre-wrap">{row.syntax}</pre>
                {row.example && <RichText text={row.example} className="text-muted" />}
                {row.note && <p className="text-muted">{row.note}</p>}
              </div>
            </li>
          ))}
        </ul>
      </section>
    </Sheet>
  );
}
