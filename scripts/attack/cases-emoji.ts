// v11 emoji mēģinājumi: katalogs, kļūdu secība un ātruma limits ar ciklu pievieno/noņem.
// Palaiž pēdējos: cikls iedarbina uzbrucēja ātruma limitu uz minūti, un tas aizsegtu citus emoji mēģinājumus.
import { errorText, writeBlocked, type Attempt, type Outcome } from "./check";
import type { Fixture } from "./fixtures";

const RLS_DENIED = "42501";
const RATE_LIMIT_TEXT = "Pārāk ātri";
const LOOP_ADDS = 31;
const LOOP_EMOJI = "🔥";

// Burti, kas izskatās pēc emoji CHECK cauruma: pilna platuma latīņu burti nav ASCII.
function fullwidthInsert(f: Fixture): Attempt {
  const own = f.ownClub;
  return {
    group: "emoji",
    name: "insert emoji 'ｆｕｃｋ' (full-width Latin)",
    expected: "refused, state unchanged",
    run: () =>
      writeBlocked(f.db, "select count(*) from emoji_reactions where message_id = $1 and user_id = $2", [own.messageId, f.attackerId], () =>
        f.attacker.from("emoji_reactions").insert({ message_id: own.messageId, user_id: f.attackerId, emoji: "ｆｕｃｋ" }),
      ),
  };
}

// Ne-biedrs uz dzēstu privātu ziņu: jāsaņem RLS kļūda, nevis trigera teksts "Dzēstai ziņai".
function deletedPrivateMessage(f: Fixture): Attempt {
  const p = f.privateClub;
  return {
    group: "emoji",
    name: "insert emoji on deleted private message",
    expected: `error ${RLS_DENIED}, no trigger text`,
    run: async () => {
      const outcome = await writeBlocked(
        f.db,
        "select count(*) from emoji_reactions where message_id = $1",
        [p.deletedMessageId],
        () => f.attacker.from("emoji_reactions").insert({ message_id: p.deletedMessageId, user_id: f.attackerId, emoji: LOOP_EMOJI }),
      );
      return { ...outcome, refused: outcome.refused && outcome.got.startsWith(`error ${RLS_DENIED}`) };
    },
  };
}

// Pievieno un noņem to pašu emoji savā grupā. Žurnāls skaita arī noņemtās, tāpēc ne vēlāk kā 31. pievienošana jāatsaka.
// Atteikums der tikai ar ātruma limita tekstu un tikai pēc vismaz vienas veiksmīgas pievienošanas.
async function addRemoveLoop(f: Fixture): Promise<Outcome> {
  const own = f.ownClub;
  const table = () => f.attacker.from("emoji_reactions");
  for (let add = 1; add <= LOOP_ADDS; add += 1) {
    const { error } = await table().insert({ message_id: own.messageId, user_id: f.attackerId, emoji: LOOP_EMOJI });
    if (error) {
      const left = await f.db.query("select count(*)::int n from emoji_reactions where message_id = $1 and user_id = $2 and emoji = $3", [
        own.messageId,
        f.attackerId,
        LOOP_EMOJI,
      ]);
      const limited = add > 1 && error.message.includes(RATE_LIMIT_TEXT) && left.rows[0]?.n === 0;
      return { refused: limited, got: `add ${add}: ${errorText(error)}` };
    }
    const removed = await table().delete().eq("message_id", own.messageId).eq("user_id", f.attackerId).eq("emoji", LOOP_EMOJI);
    if (removed.error) return { refused: false, got: `remove ${add}: ${errorText(removed.error)}` };
  }
  return { refused: false, got: `${LOOP_ADDS} adds accepted` };
}

export function emojiAttempts(f: Fixture): Attempt[] {
  return [
    fullwidthInsert(f),
    deletedPrivateMessage(f),
    {
      group: "emoji",
      name: `add/remove emoji loop ${LOOP_ADDS} times`,
      expected: `rate limit by add ${LOOP_ADDS}`,
      run: () => addRemoveLoop(f),
    },
  ];
}
