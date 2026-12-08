// Projektu limiti (v20, BACKLOG 23): 3 iesniegumi Rīgas dienā, viens repozitorijs vienreiz.
// Saraksta beigās: uzbrucējam ar pg ieliek 3 šodienas projektus, un pēc tam trigeris atsaka katru nākamo.
// Agrāk to darīt nedrīkst, citādi ievaddatu mēģinājumi (cases-input) dabūtu P0001 pirms CHECK un pierādītu ne to.
// Tīrīšana nav vajadzīga: projekti iet līdzi profilam, kad cleanupFixture dzēš auth.users.
import { callBlocked, writeBlocked, type Attempt, type Outcome } from "./check";
import type { Fixture } from "./fixtures";

const OWN_SHIPS = "select id, created_at, is_demo from ships where user_id = $1 order by id";

async function fillTodayLimit(f: Fixture): Promise<void> {
  await f.db.query("delete from ships where user_id = $1", [f.attackerId]);
  await f.db.query(
    `insert into ships (user_id, title, repo_url)
     select $1, 'Limita projekts ' || g, 'https://github.com/e2e/limit-' || g from generate_series(1, 3) g`,
    [f.attackerId],
  );
}

export function shipLimitAttempts(f: Fixture): Attempt[] {
  const g = "ships-limit";
  const me = f.attackerId;
  const ship = (n: string) => ({ user_id: me, title: `Ceturtais ${n}`, repo_url: `https://github.com/e2e/limit-${n}` });
  const blocked = (action: () => PromiseLike<{ data: unknown; error: { code?: string; message: string } | null }>) => (): Promise<Outcome> =>
    writeBlocked(f.db, OWN_SHIPS, [me], action);

  return [
    {
      group: g,
      name: "attacker 4th ship today",
      expected: "unchanged",
      run: async () => {
        await fillTodayLimit(f);
        return writeBlocked(f.db, OWN_SHIPS, [me], () => f.attacker.from("ships").insert(ship("4")));
      },
    },
    { group: g, name: "attacker 4th ship with is_demo", expected: "unchanged", run: blocked(() => f.attacker.from("ships").insert({ ...ship("5"), is_demo: true })) },
    {
      group: g,
      name: "attacker 4th ship dated yesterday",
      expected: "unchanged",
      run: blocked(() => f.attacker.from("ships").insert({ ...ship("6"), created_at: new Date(Date.now() - 2 * 86_400_000).toISOString() })),
    },
    {
      group: g,
      name: "attacker moves own ship to yesterday",
      expected: "unchanged",
      run: blocked(() => f.attacker.from("ships").update({ created_at: "2020-01-01T00:00:00Z" }).eq("user_id", me)),
    },
    { group: g, name: "attacker deletes own ship to free a slot", expected: "unchanged", run: blocked(() => f.attacker.from("ships").delete().eq("user_id", me)) },
    { group: g, name: "attacker vaibo_ships_today(victim)", expected: "error", run: () => callBlocked(() => f.attacker.rpc("vaibo_ships_today", { p_user: f.victimId })) },
    { group: g, name: "anon rpc_ships_left_today", expected: "error", run: () => callBlocked(() => f.anon.rpc("rpc_ships_left_today")) },
  ];
}
