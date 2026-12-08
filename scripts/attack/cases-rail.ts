// Grupu joslas izkārtojums (v17, BACKLOG 8). rail_layouts lasa tikai īpašnieks, raksta tikai rpc_save_rail_layout.
// Upura rinda tiek ielikta ar pg. Tīrīšana nav vajadzīga: rinda iet līdzi profilam, kad cleanupFixture dzēš auth.users.
import { randomUUID } from "node:crypto";
import { errorText, readBlocked, writeBlocked, type Attempt, type Outcome } from "./check";
import type { Fixture } from "./fixtures";

const TABLE = "rail_layouts";
const LAYOUT_OF = "select layout, updated_at from rail_layouts where user_id = $1";

function clubLayout(clubId: string) {
  return { v: 1, items: [{ t: "club", id: clubId }] };
}

// rpc bez atgriežamās vērtības: atteikums ir tikai kļūda. Tukša atbilde nozīmētu veiksmīgu izsaukumu.
async function rpcErrors(action: () => PromiseLike<{ error: { code?: string; message: string } | null }>): Promise<Outcome> {
  const { error } = await action();
  return error ? { refused: true, got: errorText(error) } : { refused: false, got: "CALL SUCCEEDED" };
}

export async function railAttempts(f: Fixture): Promise<Attempt[]> {
  await f.db.query("select save_rail_layout($1, $2::jsonb)", [f.victimId, JSON.stringify(clubLayout(f.privateClub.id))]);
  // Uzbrucējam savas rindas nav: "lasīt visu" ar 0 rindām pierāda, ka svešas nav redzamas.
  await f.db.query("delete from rail_layouts where user_id = $1", [f.attackerId]);

  const evil = clubLayout(randomUUID());
  const g = "rail";

  return [
    { group: g, name: "attacker read victim rail layout", expected: "0 rows or error", run: () => readBlocked(f.attacker.from(TABLE).select("*").eq("user_id", f.victimId)) },
    { group: g, name: "attacker read all rail layouts", expected: "0 rows or error", run: () => readBlocked(f.attacker.from(TABLE).select("*")) },
    { group: g, name: "anon read rail layouts", expected: "0 rows or error", run: () => readBlocked(f.anon.from(TABLE).select("*")) },
    {
      group: g,
      name: "attacker insert own rail layout directly",
      expected: "unchanged",
      run: () => writeBlocked(f.db, LAYOUT_OF, [f.attackerId], () => f.attacker.from(TABLE).insert({ user_id: f.attackerId, layout: evil })),
    },
    {
      group: g,
      name: "attacker upsert victim rail layout",
      expected: "unchanged",
      run: () => writeBlocked(f.db, LAYOUT_OF, [f.victimId], () => f.attacker.from(TABLE).upsert({ user_id: f.victimId, layout: evil })),
    },
    {
      group: g,
      name: "attacker update victim rail layout",
      expected: "unchanged",
      run: () => writeBlocked(f.db, LAYOUT_OF, [f.victimId], () => f.attacker.from(TABLE).update({ layout: evil }).eq("user_id", f.victimId)),
    },
    {
      group: g,
      name: "attacker delete victim rail layout",
      expected: "unchanged",
      run: () => writeBlocked(f.db, LAYOUT_OF, [f.victimId], () => f.attacker.from(TABLE).delete().eq("user_id", f.victimId)),
    },
    {
      group: g,
      name: "attacker save_rail_layout for victim",
      expected: "unchanged",
      run: () => writeBlocked(f.db, LAYOUT_OF, [f.victimId], () => f.attacker.rpc("save_rail_layout", { p_user: f.victimId, p_layout: evil })),
    },
    {
      group: g,
      name: "attacker rpc_save_rail_layout with extra key",
      expected: "unchanged",
      run: () => writeBlocked(f.db, LAYOUT_OF, [f.attackerId], () => f.attacker.rpc("rpc_save_rail_layout", { p_layout: { ...evil, admin: true } })),
    },
    { group: g, name: "anon rpc_save_rail_layout", expected: "error", run: () => rpcErrors(() => f.anon.rpc("rpc_save_rail_layout", { p_layout: evil })) },
  ];
}
