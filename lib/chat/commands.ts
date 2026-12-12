// Čata komandas: "/" izvēlne, /help panelis un komandas atpazīšana pirms sūtīšanas.
// Tīras funkcijas bez DOM, tās izmanto Composer, HelpSheet un vienību testi.

export type CommandId = "help" | "so" | "code" | "gif" | "emoji" | "file" | "sticker";

export interface ChatCommand {
  id: CommandId;
  name: string;
  aliases: string[];
  // Teksts aiz komandas. Tikai /so to prasa.
  arg?: string;
  description: string;
}

export const CHAT_COMMANDS: ChatCommand[] = [
  { id: "help", name: "help", aliases: ["paligs", "palīgs"], description: "Visas komandas un noformējums" },
  { id: "so", name: "so", aliases: ["meklēt", "meklet"], arg: "jautājums", description: "Meklē Stack Overflow" },
  { id: "code", name: "kods", aliases: ["code"], description: "Ieliek koda bloku" },
  { id: "gif", name: "gif", aliases: [], description: "Atver GIF izvēlni" },
  { id: "emoji", name: "emoji", aliases: [], description: "Atver emoji izvēlni" },
  { id: "file", name: "fails", aliases: ["file"], description: "Pievieno failu līdz 10 MB" },
  { id: "sticker", name: "uzlime", aliases: ["uzlīme", "sticker"], description: "Sūta uzlīmi" },
];

export const CODE_FENCE_TEMPLATE = "```\n\n```";
// Kursors stāv tukšajā rindā starp ``` rindām.
export const CODE_FENCE_CARET = 4;

const COMMAND_TOKEN = /^\/([\p{L}]*)$/u;
const COMMAND_LINE = /^\/([\p{L}]+)(?:\s+([\s\S]*))?$/u;

function names(c: ChatCommand) {
  return [c.name, ...c.aliases];
}

// Izvēlne ir atvērta, kamēr lauks ir "/" un burti bez atstarpes. Atgriež ievadīto daļu vai null.
export function commandQuery(body: string): string | null {
  const m = COMMAND_TOKEN.exec(body);
  return m ? m[1].toLowerCase() : null;
}

export function matchCommands(query: string): ChatCommand[] {
  const q = query.toLowerCase();
  return CHAT_COMMANDS.filter((c) => names(c).some((n) => n.startsWith(q)));
}

export interface ParsedCommand {
  command: ChatCommand;
  arg: string;
}

// "/so kā lasīt CSV" kļūst par { command: so, arg: "kā lasīt CSV" }. Nezināma komanda ir parasta ziņa.
export function parseCommand(text: string): ParsedCommand | null {
  const m = COMMAND_LINE.exec(text.trim());
  if (!m) return null;
  const word = m[1].toLowerCase();
  const command = CHAT_COMMANDS.find((c) => names(c).includes(word));
  if (!command) return null;
  const arg = (m[2] ?? "").trim();
  if (command.arg && !arg) return null;
  return { command, arg };
}
