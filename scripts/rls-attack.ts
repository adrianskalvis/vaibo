// `npm run db:attack`: mēģina apiet RLS un funkciju tiesības Supabase mākonī kā parasts lietotājs un viesis.
// Izveido 2 testa lietotājus (e2e-attack-*@dev.vaibo.test, tos tīra arī `npm run test:cleanup`),
// upura privāto grupu ar saturu un upura privātos ierakstus. Beigās visu izdzēš.
// Katram mēģinājumam jābeidzas ar atteikumu. Jebkurš FAIL: izejas kods 1.
// Atslēgas, paroles un DB URL netiek izdrukātas.
import { describeError } from "./demo/env";
import type { Attempt, Outcome } from "./attack/check";
import { anonReads, attackerReads } from "./attack/cases-read";
import { anonRpcs, attackerRpcs } from "./attack/cases-rpc";
import { storageAttempts } from "./attack/cases-storage";
import { anonWrites, attackerWrites } from "./attack/cases-write";
import { emojiAttempts } from "./attack/cases-emoji";
import { floodAttempts, inputAttempts } from "./attack/cases-input";
import { cleanupGifFixture, gifAttempts, type GifCreated } from "./attack/cases-gif";
import { cleanupFilesFixture, filesAttempts, type FilesCreated } from "./attack/cases-files";
import { avatarsAttempts, cleanupAvatarsFixture, type AvatarsCreated } from "./attack/cases-avatars";
import { railAttempts } from "./attack/cases-rail";
import { softDeleteAttempts } from "./attack/cases-softdelete";
import { friendsAttempts } from "./attack/cases-friends";
import { menuAttempts } from "./attack/cases-menu";
import { shipLimitAttempts } from "./attack/cases-ships";
import { classesAttempts } from "./attack/cases-classes";
import { forumAttempts } from "./attack/cases-forum";
import { clubAdminAttempts } from "./attack/cases-club-admin";
import { compiloAttempts } from "./attack/cases-compilo";
import { cleanupCompiloSqlFixture, compiloSqlAttempts, type CompiloSqlCreated } from "./attack/cases-compilo-sql";
import { clubBanAttempts } from "./attack/cases-club-bans";
import { cleanupFixture, createFixture, type Created } from "./attack/fixtures";

type Row = { attempt: Attempt; outcome: Outcome };

async function runAttempt(attempt: Attempt): Promise<Outcome> {
  try {
    return await attempt.run();
  } catch (err) {
    // Izņēmums (piem. tīkls) nav pierādīts atteikums: skaitās FAIL, lai to pārbauda.
    return { refused: false, got: `exception: ${err instanceof Error ? err.message : String(err)}` };
  }
}

function pad(text: string, width: number): string {
  return text.length > width ? `${text.slice(0, width - 1)}…` : text.padEnd(width);
}

function printTable(rows: readonly Row[]): void {
  const widths = { group: 9, name: 46, expected: 26, got: 70 };
  console.log(
    [pad("group", widths.group), pad("attempt", widths.name), pad("expected", widths.expected), pad("got", widths.got), "result"].join(" | "),
  );
  console.log("-".repeat(widths.group + widths.name + widths.expected + widths.got + 20));
  for (const { attempt, outcome } of rows) {
    console.log(
      [
        pad(attempt.group, widths.group),
        pad(attempt.name, widths.name),
        pad(attempt.expected, widths.expected),
        pad(outcome.got, widths.got),
        outcome.refused ? "PASS" : "FAIL",
      ].join(" | "),
    );
  }
}

async function main(): Promise<number> {
  const created: Created = { db: null, admin: null, userIds: [], prize: null };
  const gifCreated: GifCreated = { messageId: null, fixtureGifInserted: false };
  const filesCreated: FilesCreated = { paths: [] };
  const avatarsCreated: AvatarsCreated = { paths: [] };
  const compiloSqlCreated: CompiloSqlCreated = { paths: [] };
  let failures = 0;
  try {
    const fixture = await createFixture(created);
    const attempts: Attempt[] = [
      ...attackerReads(fixture),
      ...anonReads(fixture),
      ...attackerRpcs(fixture),
      ...anonRpcs(fixture),
      ...anonWrites(fixture),
      ...(await storageAttempts(fixture)),
      // Rakstīšana pēdējā: daži mēģinājumi (ja ir caurums) maina uzbrucēja tiesības savā grupā.
      ...attackerWrites(fixture),
      // Ļauni ievaddati ar tiešu PostgREST pieprasījumu (cikls 6).
      ...(await inputAttempts(fixture)),
      // GIF pirms emoji, jo emoji cikls jāpalaiž pēdējais.
      ...(await gifAttempts(fixture, gifCreated)),
      // Faili (v14): upura privātās grupas fails, augšupielāde svešā mapē, sveša faila piesaiste.
      ...(await filesAttempts(fixture, filesCreated)),
      // Profila bilde (v15): spainis avatars un avatar_url tikai caur serveri vai savu uzlīmi.
      ...(await avatarsAttempts(fixture, avatarsCreated)),
      // Grupu joslas izkārtojums (v17): lasa tikai īpašnieks, raksta tikai rpc_save_rail_layout.
      ...(await railAttempts(fixture)),
      // Mīkstā dzēšana (v18): dzēš tikai rpc_delete_*, izdzēsto neredz, ziņojumus izskata tikai globālais administrators.
      // Pirms emoji cikla: viens emoji mēģinājums uz izdzēstas tēmas.
      ...(await softDeleteAttempts(fixture)),
      // Draugi (v19): raksta tikai rpc, pending redz tikai dalībnieki, bloķētais neredz bloķētāja draugus.
      ...(await friendsAttempts(fixture, created)),
      // Ziņas izvēlne (v25): svešs saglabāto saraksts, piespraušana kā biedrs, privātas grupas ziņas pārsūtīšana uz citu grupu.
      ...(await menuAttempts(fixture, created)),
      // Klases (v22): svešas klases uzdevumi, klasesbiedra darbs un fails, vērtēšana, Classroom žetoni un servera funkcijas.
      ...(await classesAttempts(fixture, created, filesCreated)),
      // Galvenais forums (v28): grupu birkas tikai caur rpc, svešas grupas birka, sveša tēma, tēma grupas forumā.
      ...(await forumAttempts(fixture)),
      // Grupas iestatījumi (v30): biedru izņem tikai rpc, birku pārdēvē tikai rpc, ielūguma kods, galvenā grupa publiska.
      ...(await clubAdminAttempts(fixture)),
      // Bloķēšana (v32): bloķētais neatgriežas pa nevienu ceļu, neatbloķē sevi, sarakstu redz tikai kapteinis.
      ...(await clubBanAttempts(fixture)),
      // Compilo fragmenti (v31): svešs nekopīgots fragments, sveša rinda, user_id un is_demo maiņa, 201. fragments.
      ...(await compiloAttempts(fixture)),
      // Compilo SQL kopijas (v41): tikai savas vietas main, db2, db3. Cits nosaukums, sveša mape, sveša db3.
      ...(await compiloSqlAttempts(fixture, compiloSqlCreated)),
      // Pēc visiem: emoji cikls iedarbina uzbrucēja ātruma limitu.
      ...emojiAttempts(fixture),
      // Ziņojumu un grupu plūdi atstāj rindas, tāpēc pašās beigās.
      ...floodAttempts(fixture),
      // Projektu limits (v20) pašās beigās: uzbrucējs sasniedz 3 projektus, un pēc tam ievaddatu mēģinājumi vairs neko nepierādītu.
      ...shipLimitAttempts(fixture),
    ];
    const rows: Row[] = [];
    for (const attempt of attempts) {
      rows.push({ attempt, outcome: await runAttempt(attempt) });
    }
    printTable(rows);
    failures = rows.filter((r) => !r.outcome.refused).length;
    console.log(`\n${rows.length} attempts, ${rows.length - failures} PASS, ${failures} FAIL`);
  } finally {
    // GIF ziņa un GIF rinda pirms grupu dzēšanas: cleanupFixture beigās aizver db.
    const errors = [
      ...(await cleanupFilesFixture(created.admin ? { admin: created.admin } : null, filesCreated)),
      ...(await cleanupAvatarsFixture(created.admin ? { admin: created.admin } : null, avatarsCreated)),
      ...(await cleanupCompiloSqlFixture(created.admin ? { admin: created.admin } : null, compiloSqlCreated)),
      ...(await cleanupGifFixture(created.db, gifCreated)),
      ...(await cleanupFixture(created)),
    ];
    if (errors.length > 0) {
      console.error(`Tīrīšanas kļūdas:\n  ${errors.join("\n  ")}`);
      failures += 1;
    } else {
      console.log(`Tīrīšana: ${created.userIds.length} lietotāji un testa dati izdzēsti`);
    }
  }
  return failures;
}

main()
  .then((failures) => process.exit(failures > 0 ? 1 : 0))
  .catch((err) => {
    console.error(describeError(err));
    process.exit(1);
  });
