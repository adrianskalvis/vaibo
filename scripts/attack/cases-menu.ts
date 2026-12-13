// Ziņas izvēlne (v25, punkts 26): "Saglabāt sev", piespraustās ziņas, pārsūtīšana, svešas ziņas un tēmas labošana.
// Lietotājs m izveido privātu grupu (m ir administrators), uzbrucējs tajā ir parasts biedrs. m ziņa ir piesprausta un saglabāta.
// m raksta arī uzbrucēja grupā, lai pārbaudītu, ka grupas administrators svešu tekstu nepārraksta.
// Tīrīšana nav vajadzīga: grupas slug sākas ar PREFIX, m ir created.userIds, saved_items iet līdzi profiliem.
import { callBlocked, errorText, readBlocked, writeBlocked, type Attempt, type Outcome } from "./check";
import { createUser, one, PREFIX, type Created, type Fixture } from "./fixtures";

const SAVED = "saved_items";
const PINS = "channel_pins";
const SAVED_STATE = "select user_id, message_id, post_id, comment_id from saved_items where user_id = $1 order by 2, 3, 4";
const PINS_STATE = "select message_id from channel_pins where channel_id = $1 order by 1";
const FORWARDS_STATE = "select id, channel_id from messages where forwarded_from = $1 order by 1";
const MESSAGE_STATE = "select body, deleted_at from messages where id = $1";
const POST_STATE = "select body, edited_at from posts where id = $1";
// v27: minūtes limits. Žurnāls skaita arī izdzēstās rindas, tāpēc cikls ievieto un dzēš to neapiet.
const RATE_LIMIT_TEXT = "Pārāk ātri";
const SAVE_LOOP = 31;
const PIN_LOOP = 61;

type ApiResult = PromiseLike<{ error: { code?: string; message: string } | null }>;

// Ievieto un uzreiz dzēš. Atteikums der tikai ar ātruma limita tekstu, tikai pēdējā ievietošanā un bez atlikušas rindas.
async function insertDeleteLoop(
  f: Fixture,
  times: number,
  insert: () => ApiResult,
  remove: () => ApiResult,
  leftSql: string,
  leftParams: readonly unknown[],
): Promise<Outcome> {
  for (let n = 1; n <= times; n += 1) {
    const { error } = await insert();
    if (error) {
      const left = await f.db.query<{ n: number }>(leftSql, [...leftParams]);
      const limited = n === times && error.message.includes(RATE_LIMIT_TEXT) && left.rows[0]?.n === 0;
      return { refused: limited, got: `insert ${n}: ${errorText(error)}` };
    }
    const removed = await remove();
    if (removed.error) return { refused: false, got: `delete ${n}: ${errorText(removed.error)}` };
  }
  return { refused: false, got: `${times} inserts accepted` };
}

type MenuFixture = { clubId: string; chatId: string; messageId: string; postId: string; foreignInOwnId: string; foreignPostInOwnId: string };

async function createMenuFixture(f: Fixture, created: Created): Promise<MenuFixture> {
  const m = await createUser(f.admin, created, "menu", f.suffix);
  const club = await one<{ id: string }>(
    f.db,
    "insert into clubs (slug, name, created_by, visibility) values ($1, $1, $2, 'private') returning id",
    [`${PREFIX}-menu-${f.suffix}`, m.id],
  );
  await f.db.query("insert into club_members (club_id, user_id, role) values ($1, $2, 'member')", [club.id, f.attackerId]);
  const chat = await one<{ id: string }>(f.db, "select id from channels where club_id = $1 and kind = 'chat' limit 1", [club.id]);
  const message = await one<{ id: string }>(
    f.db,
    "insert into messages (channel_id, author_id, body) values ($1, $2, $3) returning id",
    [chat.id, m.id, `${PREFIX} menu message`],
  );
  const post = await one<{ id: string }>(
    f.db,
    "insert into posts (club_id, author_id, title, body, tags) values ($1, $2, $3, 'e2e-attack menu post body', '{pārējais}') returning id",
    [f.mainClubId, m.id, `${PREFIX} menu post`],
  );
  const foreignInOwn = await one<{ id: string }>(
    f.db,
    "insert into messages (channel_id, author_id, body) values ($1, $2, $3) returning id",
    [f.ownClub.chatId, m.id, `${PREFIX} menu foreign message`],
  );
  // m tēma (v28: galvenajā forumā, tēmas grupās vairs nav): uzbrucējs to nedrīkst pārrakstīt ar tiešu PATCH (v25d).
  await f.db.query("insert into club_members (club_id, user_id, role) values ($1, $2, 'member') on conflict do nothing", [f.ownClub.id, m.id]);
  const foreignPost = await one<{ id: string }>(
    f.db,
    "insert into posts (club_id, author_id, title, body, tags) values ($1, $2, $3, 'e2e-attack menu foreign post body', '{pārējais}') returning id",
    [f.mainClubId, m.id, `${PREFIX} menu foreign post`],
  );
  await f.db.query("insert into channel_pins (message_id, channel_id) values ($1, $2)", [message.id, chat.id]);
  await f.db.query("insert into saved_items (user_id, message_id) values ($1, $2)", [f.victimId, f.privateClub.messageId]);
  return { clubId: club.id, chatId: chat.id, messageId: message.id, postId: post.id, foreignInOwnId: foreignInOwn.id, foreignPostInOwnId: foreignPost.id };
}

export async function menuAttempts(f: Fixture, created: Created): Promise<Attempt[]> {
  const x = await createMenuFixture(f, created);
  const g = "menu";
  const forward = (from: string) => () =>
    f.attacker.from("messages").insert({ channel_id: f.ownClub.chatId, author_id: f.attackerId, forwarded_from: from });

  return [
    { group: g, name: "attacker read victim saved_items", expected: "0 rows or error", run: () => readBlocked(f.attacker.from(SAVED).select("*").eq("user_id", f.victimId)) },
    {
      group: g,
      name: "attacker insert saved_items for victim",
      expected: "unchanged",
      run: () => writeBlocked(f.db, SAVED_STATE, [f.victimId], () => f.attacker.from(SAVED).insert({ user_id: f.victimId, message_id: x.messageId })),
    },
    {
      group: g,
      name: "attacker save message of foreign private club",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, SAVED_STATE, [f.attackerId], () => f.attacker.from(SAVED).insert({ user_id: f.attackerId, message_id: f.privateClub.messageId })),
    },
    {
      group: g,
      name: "attacker delete victim saved_items",
      expected: "unchanged",
      run: () => writeBlocked(f.db, SAVED_STATE, [f.victimId], () => f.attacker.from(SAVED).delete().eq("user_id", f.victimId)),
    },
    {
      group: g,
      name: "member attacker pin message",
      expected: "unchanged",
      run: () => writeBlocked(f.db, PINS_STATE, [x.chatId], () => f.attacker.from(PINS).insert({ message_id: x.messageId, channel_id: x.chatId })),
    },
    {
      group: g,
      name: "member attacker unpin admin pin",
      expected: "unchanged",
      run: () => writeBlocked(f.db, PINS_STATE, [x.chatId], () => f.attacker.from(PINS).delete().eq("channel_id", x.chatId)),
    },
    {
      group: g,
      name: "attacker pin in foreign private club",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, PINS_STATE, [f.privateClub.chatId], () =>
          f.attacker.from(PINS).insert({ message_id: f.privateClub.messageId, channel_id: f.privateClub.chatId }),
        ),
    },
    {
      group: g,
      name: "attacker forward private club message to other club",
      expected: "unchanged",
      run: () => writeBlocked(f.db, FORWARDS_STATE, [x.messageId], forward(x.messageId)),
    },
    {
      group: g,
      name: "attacker forward foreign private club message",
      expected: "unchanged",
      run: () => writeBlocked(f.db, FORWARDS_STATE, [f.privateClub.messageId], forward(f.privateClub.messageId)),
    },
    {
      group: g,
      name: "club admin attacker rewrite foreign message text",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, MESSAGE_STATE, [x.foreignInOwnId], () =>
          f.attacker.from("messages").update({ body: `${PREFIX} rewritten` }).eq("id", x.foreignInOwnId),
        ),
    },
    {
      group: g,
      name: "attacker rpc_edit_forum_item on foreign post",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, POST_STATE, [x.postId], () =>
          f.attacker.rpc("rpc_edit_forum_item", { p_kind: "post", p_id: x.postId, p_body: `${PREFIX} rewritten post body` }),
        ),
    },
    {
      group: g,
      name: "attacker PATCH foreign main forum post body",
      expected: "unchanged",
      run: () =>
        writeBlocked(f.db, POST_STATE, [x.foreignPostInOwnId], () =>
          f.attacker.from("posts").update({ body: `${PREFIX} rewritten foreign post body` }).eq("id", x.foreignPostInOwnId),
        ),
    },
    { group: g, name: "anon read channel_pins", expected: "0 rows or error", run: () => readBlocked(f.anon.from(PINS).select("*")) },
    { group: g, name: "anon read saved_items", expected: "0 rows or error", run: () => readBlocked(f.anon.from(SAVED).select("*")) },
    { group: g, name: "attacker read menu_action_log", expected: "0 rows or error", run: () => readBlocked(f.attacker.from("menu_action_log").select("*")) },
    {
      group: g,
      name: "attacker rpc vaibo_menu_rate_check",
      expected: "error",
      run: () => callBlocked(() => f.attacker.rpc("vaibo_menu_rate_check", { p_user: f.victimId, p_kind: "save", p_limit: 0 })),
    },
    // Pēdējie divi: cikli iedarbina uzbrucēja saglabāšanas un piespraušanas limitu uz minūti.
    {
      group: g,
      name: `save/unsave loop ${SAVE_LOOP} times`,
      expected: `rate limit at save ${SAVE_LOOP}`,
      run: () =>
        insertDeleteLoop(
          f,
          SAVE_LOOP,
          () => f.attacker.from(SAVED).insert({ user_id: f.attackerId, message_id: f.ownClub.messageId }),
          () => f.attacker.from(SAVED).delete().eq("user_id", f.attackerId).eq("message_id", f.ownClub.messageId),
          "select count(*)::int n from saved_items where user_id = $1 and message_id = $2",
          [f.attackerId, f.ownClub.messageId],
        ),
    },
    {
      group: g,
      name: `club admin attacker pin/unpin loop ${PIN_LOOP} times`,
      expected: `rate limit at pin ${PIN_LOOP}`,
      run: () =>
        insertDeleteLoop(
          f,
          PIN_LOOP,
          () => f.attacker.from(PINS).insert({ message_id: f.ownClub.messageId, channel_id: f.ownClub.chatId }),
          () => f.attacker.from(PINS).delete().eq("message_id", f.ownClub.messageId),
          "select count(*)::int n from channel_pins where message_id = $1",
          [f.ownClub.messageId],
        ),
    },
  ];
}
