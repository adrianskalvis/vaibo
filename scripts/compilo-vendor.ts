// Vaibo Compilo (BACKLOG 31): nokopē Pyodide, PHP un PGlite WebAssembly failus no node_modules uz public/compilo-vendor.
// Mape nav gitā (lieli faili), to izveido `predev` un `prebuild`. Smilškastes iframe tos ielādē ar CORS.
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const ROOT = join(__dirname, "..");
const OUT = join(ROOT, "public", "compilo-vendor");
const PHP_VERSION = "8.4";

const PYODIDE_FILES = ["pyodide.mjs", "pyodide.asm.mjs", "pyodide.asm.wasm", "python_stdlib.zip", "pyodide-lock.json"];
const PHP_FILES = [
  "_Event.mjs",
  "OutputBuffer.mjs",
  "PhpBase.mjs",
  "PhpWeb.mjs",
  "PhpWebBase.mjs",
  "fsOps.mjs",
  "resolveDependencies.mjs",
  "webTransactions.mjs",
  `php${PHP_VERSION}-web.mjs`,
];

function copyAll(fromDir: string, toDir: string, files: string[]): void {
  mkdirSync(toDir, { recursive: true });
  for (const file of files) {
    const source = join(fromDir, file);
    if (!existsSync(source)) throw new Error(`Compilo: trūkst ${source}. Palaid npm install.`);
    copyFileSync(source, join(toDir, file));
  }
}

// PGlite (Apache-2.0): PostgreSQL kā WebAssembly SQL valodai (BACKLOG 32). Vajag tikai pārlūka ESM failus.
function pgliteFiles(dir: string): string[] {
  return readdirSync(dir).filter((f) => /^(index|chunk-[A-Z0-9]+)\.js$|^(pglite|initdb)\.(wasm|data|js)$/.test(f));
}

function phpWasmFile(phpDir: string): string {
  const runtime = readFileSync(join(phpDir, `php${PHP_VERSION}-web.mjs`), "utf8");
  const match = runtime.match(/new URL\("([0-9a-f]{40}\.wasm)"/);
  if (!match) throw new Error("Compilo: PHP wasm faila nosaukums nav atrasts.");
  return match[1];
}

function main(): void {
  const modules = join(ROOT, "node_modules");
  rmSync(OUT, { recursive: true, force: true });
  copyAll(join(modules, "pyodide"), join(OUT, "pyodide"), PYODIDE_FILES);
  const phpDir = join(modules, "php-wasm");
  copyAll(phpDir, join(OUT, "php"), [...PHP_FILES, phpWasmFile(phpDir)]);
  const pgliteDir = join(modules, "@electric-sql", "pglite", "dist");
  copyAll(pgliteDir, join(OUT, "pglite"), pgliteFiles(pgliteDir));
  // pg_dump eksportam "Eksportēt .sql" (pglite-tools, Apache-2.0).
  const toolsDir = join(modules, "@electric-sql", "pglite-tools", "dist");
  copyAll(toolsDir, join(OUT, "pglite-tools"), readdirSync(toolsDir).filter((f) => /^(pg_dump\.(js|wasm)|chunk-[A-Z0-9]+\.js)$/.test(f)));
  console.log(
    `Compilo: ${readdirSync(join(OUT, "pyodide")).length} Pyodide, ${readdirSync(join(OUT, "php")).length} PHP un ${readdirSync(join(OUT, "pglite")).length} PGlite faili.`,
  );
}

main();
