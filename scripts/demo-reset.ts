// `npm run demo:reset`: izdzēš visus demo datus un demo auth lietotājus.
// Dienas uzdevumi un balvas paliek.
import { adminClient, connectDb, describeError } from "./demo/env";
import { resetDemo } from "./demo/reset";

async function main(): Promise<void> {
  const db = await connectDb();
  try {
    const counts = await resetDemo(db, adminClient());
    for (const [name, n] of Object.entries(counts)) {
      console.log(`${name}: ${n}`);
    }
  } finally {
    await db.end();
  }
}

main().catch((err: unknown) => {
  console.error(`Kļūda: ${describeError(err)}`);
  process.exit(1);
});
