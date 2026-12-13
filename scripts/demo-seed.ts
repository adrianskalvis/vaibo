// Demo dati: `npm run demo:seed`. Ar `--force` vispirms izdzēš esošos demo datus.
// Auth lietotājus veido ar servisa atslēgu, visu pārējo vienā SQL transakcijā,
// caur tām pašām funkcijām, ko lieto lietotne (register_for_event, complete_quest, review_ship, grant_sticker).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, adminClient, connectDb, describeError, envValue } from "./demo/env";
import { resetDemo } from "./demo/reset";
import { DEMO_USERS } from "./demo/data-users";
import { DEMO_QUESTS } from "./demo/data-quests";
import type { Ctx } from "./demo/context";
import { createUsers, nudgeBaseEvents, placeCoverStickers, setupClubs, setupEvents, setupProfiles } from "./demo/seed-people";
import { seedChat, seedForum, seedReports } from "./demo/seed-content";
import { seedEmojiReactions } from "./demo/seed-reactions";
import { seedGifs } from "./demo/seed-gifs";
import { seedFiles } from "./demo/seed-files";
import { seedAvatars } from "./demo/seed-avatars";
import { seedFriends } from "./demo/seed-friends";
import { seedCompilo } from "./demo/seed-compilo";
import { seedBackup, seedPastXp, seedPrizes, seedQuestHistory, seedQuests, seedRaffle, seedShips } from "./demo/seed-economy";
import { resetRandom } from "./demo/rand";

const ANSWERS_FILE = join(ROOT, "scripts", "demo-quest-answers.md");

async function seedAll(ctx: Ctx): Promise<void> {
  await setupProfiles(ctx);
  await setupClubs(ctx);
  console.log(`Grupas: ${ctx.clubs.size - 1} (bez galvenās)`);
  await setupEvents(ctx);
  const nudged = await nudgeBaseEvents(ctx);
  console.log(`Pasākumi: 12 demo, bāzes pasākumiem pieteikts ${nudged}`);
  const forum = await seedForum(ctx);
  console.log(`Forums: ${forum.posts} tēmas, ${forum.comments} atbildes, ${forum.votes} balsis`);
  const chat = await seedChat(ctx);
  console.log(`Čats: ${Object.entries(chat).map(([k, v]) => `${k} ${v}`).join(", ")}`);
  console.log(`Ziņojumi: ${await seedReports(ctx)}`);
  console.log(`Jaunas balvas: ${await seedPrizes(ctx)}`);
  const quests = await seedQuests(ctx);
  console.log(`Dienas uzdevumi: ${quests.added} jauni, ${quests.fixed} papildināti ar atbildi`);
  await seedPastXp(ctx);
  console.log(`Izpildīti uzdevumi: ${await seedQuestHistory(ctx)}`);
  const ships = await seedShips(ctx);
  console.log(`Projekti: ${ships.approved} apstiprināti, ${ships.pending} gaida`);
  console.log(`Izlozes dalībnieki: ${await seedRaffle(ctx)}`);
  await seedBackup(ctx);
  console.log(`Uzlīmes uz vākiem: ${await placeCoverStickers(ctx)}`);
  // Pēdējais solis, lai nejaušības secība iepriekšējiem soļiem paliek tāda pati kā līdz šim.
  const emoji = await seedEmojiReactions(ctx.db, ctx.now);
  console.log(`Emoji reakcijas: ${emoji.message} ziņām, ${emoji.post} tēmām, ${emoji.comment} atbildēm`);
  // GIF pēc reakcijām: nejaušības secība iepriekšējiem soļiem nemainās. Bez atslēgas solis izlaists.
  console.log(`GIF ziņas: ${await seedGifs(ctx.db, optionalEnv("GIPHY_API_KEY"), ctx.now)}`);
  const files = await seedFiles(ctx.db, ctx.now);
  console.log(`Faili čatos: ${files.files} faili, ${files.code} koda ziņas`);
  console.log(`Demo uzlīmju avatāri: ${await seedAvatars(ctx.db)}`);
  const friends = await seedFriends(ctx.db);
  console.log(`Demo draudzības: ${friends.accepted} apstiprinātas, ${friends.pending} gaida`);
  console.log(`Compilo fragmenti: ${await seedCompilo(ctx.db)}`);
}

function optionalEnv(key: string): string | undefined {
  try {
    return envValue(key);
  } catch {
    return undefined;
  }
}

// Atbilžu saraksts cilvēkam: tikai uzdevumi, kuru hash sakrīt ar šī faila atbildēm.
async function writeAnswers(ctx: Ctx): Promise<void> {
  const res = await ctx.db.query<{ quest_date: string; title: string; answer_hash: string }>(
    "select quest_date::text, title, answer_hash from daily_quests where quest_date >= vaibo_today() - 7 order by quest_date",
  );
  const hashes = await ctx.db.query<{ answer: string; hash: string }>(
    "select a as answer, encode(extensions.digest(lower(trim(a)), 'sha256'), 'hex') as hash from unnest($1::text[]) as a",
    [DEMO_QUESTS.map((q) => q.answer)],
  );
  const byHash = new Map<string, string>();
  for (const r of hashes.rows) {
    if (!byHash.has(r.hash)) byHash.set(r.hash, r.answer);
  }
  const rows = res.rows.map((r) => `| ${r.quest_date} | ${r.title.replace(/\|/g, "\\|")} | \`${byHash.get(r.answer_hash) ?? "?"}\` |`);
  const text = [
    "# Dienas uzdevumu atbildes (demo)",
    "",
    "Ģenerē `npm run demo:seed`. Atbildi salīdzina pēc `lower(trim(...))`.",
    "",
    "| Datums | Jautājums | Atbilde |",
    "| --- | --- | --- |",
    ...rows,
    "",
  ].join("\n");
  writeFileSync(ANSWERS_FILE, text);
}

async function main(): Promise<void> {
  const force = process.argv.includes("--force");
  const started = Date.now();
  const db = await connectDb();
  const sb = adminClient();
  try {
    const existing = await db.query<{ n: number }>("select count(*)::int as n from profiles where is_demo");
    if (existing.rows[0].n > 0 && !force) {
      console.log(`Demo dati jau ir (${existing.rows[0].n} profili). Lai sētu no jauna: npm run demo:seed -- --force`);
      return;
    }
    if (force) console.log("Dzēšu esošos demo datus:", await resetDemo(db, sb));

    resetRandom();
    const users = await createUsers(sb, db);
    console.log(`Lietotāji: ${users.size} izveidoti`);
    const ctx: Ctx = {
      db, now: Date.now(), users,
      plus: new Set(DEMO_USERS.filter((u) => u.plus).map((u) => u.handle)),
      clubs: new Map(),
    };
    await db.query("begin");
    try {
      await seedAll(ctx);
      await db.query("commit");
    } catch (err) {
      await db.query("rollback");
      console.error(`Kļūda, viss atcelts: ${describeError(err)}`);
      console.log("Tīru izveidotos lietotājus:", await resetDemo(db, sb));
      process.exitCode = 1;
      return;
    }
    await writeAnswers(ctx);
    console.log(`Gatavs ${((Date.now() - started) / 1000).toFixed(1)} s. Atbildes: scripts/demo-quest-answers.md`);
  } finally {
    await db.end();
  }
}

main().catch((err: unknown) => {
  console.error(`Kļūda: ${describeError(err)}`);
  process.exit(1);
});
