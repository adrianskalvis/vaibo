// Vaibo Compilo (BACKLOG 31): nokopē Pyodide un PHP WebAssembly failus no node_modules uz public/compilo-vendor.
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
  console.log(`Compilo: ${readdirSync(join(OUT, "pyodide")).length} Pyodide un ${readdirSync(join(OUT, "php")).length} PHP faili.`);
}

main();
