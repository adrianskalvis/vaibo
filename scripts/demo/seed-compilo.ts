// Demo Compilo fragmenti (BACKLOG 31): 3 kopīgoti fragmenti no demo lietotājiem (python, javascript, php), is_demo = true.
// Atkārtota palaišana vispirms izdzēš demo fragmentus. demo:reset tos izdzēš līdzi profiliem (cascade).
import type { Client } from "pg";

type DemoSnippet = { handle: string; language: "python" | "javascript" | "php"; title: string; code: string; stdin: string };

const DEMO_SNIPPETS: readonly DemoSnippet[] = [
  {
    handle: "bitu_bruno",
    language: "python",
    title: "Vārdu skaitītājs",
    code: 'teksts = input()\nvardi = teksts.split()\nprint(f"Vārdi: {len(vardi)}")\nprint(f"Garākais: {max(vardi, key=len)}")\n',
    stdin: "Vaibo ir kopiena jauniešiem kas programmē",
  },
  {
    handle: "kafijas_kods",
    language: "javascript",
    title: "FizzBuzz līdz 15",
    code: 'for (let i = 1; i <= 15; i++) {\n  const out = (i % 3 === 0 ? "Fizz" : "") + (i % 5 === 0 ? "Buzz" : "");\n  console.log(out || i);\n}\n',
    stdin: "",
  },
  {
    handle: "pikselu_paula",
    language: "php",
    title: "Krāsu palete",
    code: '<?php\n$krasas = ["dzeltena" => "#FACC15", "zila" => "#3B82F6", "violeta" => "#8B5CF6"];\nforeach ($krasas as $vards => $hex) {\n  echo str_pad($vards, 10) . $hex . PHP_EOL;\n}\n',
    stdin: "",
  },
];

export async function seedCompilo(db: Client): Promise<number> {
  await db.query("delete from compilo_snippets where is_demo");
  let count = 0;
  for (const s of DEMO_SNIPPETS) {
    const res = await db.query(
      `insert into compilo_snippets (user_id, language, title, code, stdin, is_shared, is_demo)
       select id, $2, $3, $4, $5, true, true from profiles where username = $1 and is_demo`,
      [s.handle, s.language, s.title, s.code, s.stdin],
    );
    count += res.rowCount ?? 0;
  }
  return count;
}

async function main(): Promise<void> {
  const { connectDb, describeError } = await import("./env");
  const db = await connectDb();
  try {
    await db.query("begin");
    const count = await seedCompilo(db);
    await db.query("commit");
    console.log(`Demo Compilo fragmenti: ${count}`);
  } catch (err) {
    await db.query("rollback");
    console.error(`Kļūda: ${describeError(err)}`);
    process.exitCode = 1;
  } finally {
    await db.end();
  }
}

if (require.main === module) void main();
