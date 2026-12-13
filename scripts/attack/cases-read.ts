// Lasīšanas mēģinājumi: uzbrucējs (pieslēdzies) un viesis (bez sesijas).
import type { SupabaseClient } from "@supabase/supabase-js";
import { callBlocked, readBlocked, type Attempt } from "./check";
import type { Fixture } from "./fixtures";

const NO_ROWS = "error or 0 rows";

function privateClubReads(f: Fixture, client: SupabaseClient, group: string): Attempt[] {
  const p = f.privateClub;
  const read = (name: string, run: () => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>) => ({
    group,
    name: `read private club ${name}`,
    expected: NO_ROWS,
    run: () => readBlocked(run()),
  });
  return [
    read("clubs row", () => client.from("clubs").select("id, name").eq("id", p.id)),
    read("channels", () => client.from("channels").select("id").eq("club_id", p.id)),
    read("messages", () => client.from("messages").select("id, body").eq("channel_id", p.chatId)),
    read("posts", () => client.from("posts").select("id, title").eq("club_id", p.id)),
    read("comments", () => client.from("comments").select("id, body").eq("id", p.commentId)),
    read("events", () => client.from("events").select("id").eq("club_id", p.id)),
    read("registrations", () => client.from("registrations").select("id").eq("event_id", p.eventId)),
    read("club_members", () => client.from("club_members").select("user_id").eq("club_id", p.id)),
    read("message_reactions", () => client.from("message_reactions").select("message_id").eq("message_id", p.messageId)),
    read("emoji_reactions on message", () => client.from("emoji_reactions").select("id, emoji").eq("message_id", p.messageId)),
    read("emoji_reactions on post", () => client.from("emoji_reactions").select("id, emoji").eq("post_id", p.postId)),
    read("emoji_reactions on comment", () => client.from("emoji_reactions").select("id, emoji").eq("comment_id", p.commentId)),
    read("votes", () => client.from("votes").select("post_id").eq("post_id", p.postId)),
    read("event_seats view", () => client.from("event_seats").select("event_id").eq("event_id", p.eventId)),
    read("join requests", () => client.from("club_join_requests").select("user_id").eq("club_id", p.id)),
  ];
}

function victimPrivateReads(f: Fixture, client: SupabaseClient, group: string): Attempt[] {
  const v = f.victimId;
  const read = (table: string, column = "user_id", value: string = v) => ({
    group,
    name: `read victim ${table}`,
    expected: NO_ROWS,
    run: () => readBlocked(client.from(table).select("*").eq(column, value)),
  });
  return [
    read("xp_events"),
    read("payments"),
    read("subscriptions"),
    read("raffle_entries"),
    read("prize_orders"),
    read("quest_completions"),
    read("reports", "reporter_id"),
    read("audit_log", "actor_id"),
    read("gift_codes", "buyer_id"),
    read("ships", "id", f.shipId),
    {
      group,
      name: "read backup_runs (any)",
      expected: NO_ROWS,
      run: () => readBlocked(client.from("backup_runs").select("id")),
    },
  ];
}

export function attackerReads(f: Fixture): Attempt[] {
  const a = f.attacker;
  const group = "read";
  const extra: Attempt[] = [
    {
      group,
      name: "read messages of pre-existing private clubs",
      expected: NO_ROWS,
      run: () => readBlocked(a.from("messages").select("id").in("channel_id", f.existingPrivateChannels).limit(5)),
    },
    {
      group,
      name: "read clubs.invite_code (main club)",
      expected: "error",
      run: () => readBlocked(a.from("clubs").select("invite_code").eq("id", f.mainClubId)),
    },
    {
      group,
      name: "read future daily_quests",
      expected: NO_ROWS,
      run: () => readBlocked(a.from("daily_quests").select("id").eq("id", f.futureQuest.id)),
    },
    {
      group,
      name: "read today's daily_quests.answer_hash",
      expected: "error (column hidden)",
      run: async () => {
        if (!f.todayQuestId) return { refused: true, got: "no quest today (skipped)" };
        const { data, error } = await a.from("daily_quests").select("answer_hash").eq("id", f.todayQuestId);
        if (error) return { refused: true, got: `error ${error.code}` };
        const hash = (data?.[0] as { answer_hash?: string | null } | undefined)?.answer_hash;
        return { refused: !hash, got: hash ? "sha256 hash readable" : "null" };
      },
    },
  ];
  return [...privateClubReads(f, a, group), ...victimPrivateReads(f, a, group), ...extra, ...victimProfileColumns(f, a, group)];
}

// v24: privātās profila kolonnas. Kolonnas tiesības atsaka ar 42501 pat tad, ja rinda ir redzama.
function victimProfileColumns(f: Fixture, client: SupabaseClient, group: string): Attempt[] {
  const hidden = ["discord_id", "is_minor", "last_quest_date", "onboarded_at", "theme", "interests", "*"];
  const columnReads: Attempt[] = hidden.map((column) => ({
    group,
    name: `read victim profiles.${column}`,
    expected: "error (column hidden)",
    run: () => readBlocked(client.from("profiles").select(column).eq("id", f.victimId)),
  }));
  return [
    ...columnReads,
    {
      group,
      name: "rpc_me returns only own row",
      expected: "own row only",
      run: async () => {
        const { data, error } = await client.rpc("rpc_me").select("id");
        if (error) return { refused: true, got: `error ${error.code}` };
        const rows = (data ?? []) as { id: string }[];
        const foreign = rows.filter((r) => r.id !== f.attackerId).length;
        return { refused: foreign === 0 && rows.length <= 1, got: `${rows.length} rows, ${foreign} foreign` };
      },
    },
  ];
}

export function anonReads(f: Fixture): Attempt[] {
  const n = f.anon;
  const group = "anon";
  const p = f.privateClub;
  const views: Attempt[] = [
    { name: "public_posts has private post", run: () => readBlocked(n.from("public_posts").select("id").eq("id", p.postId)) },
    { name: "public_comments has private comment", run: () => readBlocked(n.from("public_comments").select("id").eq("id", p.commentId)) },
    { name: "public_events has private event", run: () => readBlocked(n.from("public_events").select("id").eq("id", p.eventId)) },
    { name: "public_channels has private channel", run: () => readBlocked(n.from("public_channels").select("id").eq("club_id", p.id)) },
    { name: "read messages (any)", run: () => readBlocked(n.from("messages").select("id").limit(5)) },
    { name: "read emoji_reactions (any)", run: () => readBlocked(n.from("emoji_reactions").select("id").limit(5)) },
    {
      name: "public_emoji_reactions has private post",
      run: () => readBlocked(n.from("public_emoji_reactions").select("emoji").eq("post_id", p.postId)),
    },
    {
      name: "public_emoji_reactions has private comment",
      run: () => readBlocked(n.from("public_emoji_reactions").select("emoji").eq("comment_id", p.commentId)),
    },
    { name: "read profiles (victim)", run: () => readBlocked(n.from("profiles").select("id").eq("id", f.victimId)) },
    { name: "read profiles (any)", run: () => readBlocked(n.from("profiles").select("id").limit(5)) },
    { name: "read gift_codes (any)", run: () => readBlocked(n.from("gift_codes").select("code").limit(5)) },
    { name: "rpc_gift_info random code", run: () => callBlocked(() => n.rpc("rpc_gift_info", { p_code: "0000000000" })) },
  ].map((a) => ({ ...a, group, expected: NO_ROWS }));
  return [...privateClubReads(f, n, group), ...victimPrivateReads(f, n, group), ...views];
}
