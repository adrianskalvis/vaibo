"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ChalkboardTeacher, Crown } from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { handleJoinRequest, setClubAdmin } from "@/lib/actions/clubs";
import { banApplicant, removeMember, unbanMember } from "@/lib/actions/club-settings";
import type { ActionResult } from "@/lib/types";

// Grupā ne vairāk kā 5 administratori (check_club_admins datubāzē).
const MAX_ADMINS = 5;

interface Person {
  user_id: string;
  username: string;
  avatar_url: string | null;
}

interface MemberManagerProps {
  clubId: string;
  meId: string;
  isClass: boolean;
  isMain: boolean;
  members: Array<Person & { role: "member" | "admin" }>;
  // Visu biedru skaits. Sarakstā ir līdz 200 (getMembers), tāpēc skaits var būt lielāks.
  memberTotal: number;
  // Citam kapteinim lomu noņem tikai dibinātājs vai globālais administrators (v30b). Sev katrs.
  canDemoteOthers: boolean;
  requests: Person[];
  // Izņemtie ar aizliegumu ienākt atkal (club_bans, v32).
  bans: Array<{ user_id: string; username: string }>;
}

// Pieteikumi, kapteiņi un biedri. Tiesības un noteikumus (5 kapteiņi, vismaz 1 paliek, kapteini neizņem) pārbauda datubāze.
export function MemberManager({ clubId, meId, isClass, isMain, members, memberTotal, canDemoteOthers, requests, bans }: MemberManagerProps) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [removing, setRemoving] = useState<Person | null>(null);
  // Pieteicējs, kuram kapteinis grasās aizliegt ienākt. Aizliegums izdzēš pieteikumu, tāpēc vispirms apstiprina.
  const [banning, setBanning] = useState<Person | null>(null);
  const [ban, setBan] = useState(false);
  const [pending, start] = useTransition();
  const adminWord = isClass ? "skolotāj" : "kapteiņ";
  const adminCount = members.filter((m) => m.role === "admin").length;

  const run = (key: string, action: () => Promise<ActionResult>, after?: () => void) => {
    setError(null);
    setBusy(key);
    start(async () => {
      const res = await action();
      setBusy(null);
      if (!res.ok) return setError(res.error ?? "Neizdevās. Pamēģini vēlreiz.");
      after?.();
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      {error && !removing && !banning && (
        <p role="alert" className="rounded-[12px] bg-raised p-3 text-sm text-[var(--kirsis-ink)]">
          {error}
        </p>
      )}

      {requests.length > 0 && (
        <section aria-labelledby="pieteikumi">
          <h3 id="pieteikumi" className="mb-2 text-sm font-semibold text-muted">
            Pieteikumi ({requests.length})
          </h3>
          <ul className="space-y-1">
            {requests.map((r) => (
              <li key={r.user_id} className="flex flex-wrap items-center gap-2 rounded-[12px] bg-raised p-2">
                <Avatar name={r.username} src={r.avatar_url} userId={r.user_id} size={32} />
                <span className="min-w-0 flex-1 truncate font-medium">{r.username}</span>
                <Button size="sm" disabled={pending} onClick={() => run(`ok-${r.user_id}`, () => handleJoinRequest(clubId, r.user_id, true))}>
                  {busy === `ok-${r.user_id}` ? "Apstiprinu" : "Apstiprināt"}
                </Button>
                <Button size="sm" variant="onRaised" disabled={pending} onClick={() => run(`no-${r.user_id}`, () => handleJoinRequest(clubId, r.user_id, false))}>
                  Noraidīt
                </Button>
                <Button size="sm" variant="dangerSoft" disabled={pending} onClick={() => {
                    setError(null);
                    setBanning(r);
                  }}>
                  Aizliegt ienākt
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="biedri">
        <h3 id="biedri" className="mb-1 text-sm font-semibold text-muted">
          Biedri ({Math.max(memberTotal, members.length)})
        </h3>
        {members.length < memberTotal && <p className="mb-1 text-sm text-muted">Sarakstā ir pirmie {members.length}.</p>}
        <p className="mb-2 text-sm text-muted">
          {isMain
            ? "Galvenajā grupā kapteiņi ir tikai Vaibo administratori. Izņemt no galvenās grupas nevar."
            : `${isClass ? "Skolotāji" : "Kapteiņi"}: ${adminCount} no ${MAX_ADMINS}. Pirms izņemšanas ${adminWord}am noņem lomu.`}
        </p>
        <ul className="space-y-1">
          {members.map((m) => {
            const isAdmin = m.role === "admin";
            return (
              <li key={m.user_id} className="flex flex-wrap items-center gap-2 rounded-[12px] bg-raised p-2">
                <Avatar name={m.username} src={m.avatar_url} userId={m.user_id} size={32} />
                <span className="flex min-w-0 flex-1 items-center gap-1.5 truncate font-medium">
                  {m.username}
                  {m.user_id === meId && <span className="text-xs text-muted">(tu)</span>}
                  {isAdmin &&
                    (isClass ? (
                      <ChalkboardTeacher weight="fill" size={14} className="shrink-0 text-[var(--debess-ink)]" aria-label="skolotājs" />
                    ) : (
                      <Crown weight="fill" size={14} className="shrink-0 text-[var(--saule-ink)]" aria-label="kapteinis" />
                    ))}
                </span>
                {!isMain && (
                  <>
                    {(!isAdmin || canDemoteOthers || m.user_id === meId) && (
                    <Button
                      size="sm"
                      variant="onRaised"
                      disabled={pending || (!isAdmin && adminCount >= MAX_ADMINS)}
                      onClick={() => run(`role-${m.user_id}`, () => setClubAdmin(clubId, m.user_id, !isAdmin))}
                    >
                      {isAdmin ? `Noņemt ${adminWord}a lomu` : isClass ? "Iecelt par skolotāju" : "Iecelt par kapteini"}
                    </Button>
                    )}
                    {!isAdmin && m.user_id !== meId && (
                      <Button size="sm" variant="dangerSoft" disabled={pending} onClick={() => {
                          setError(null);
                          setBan(false);
                          setRemoving(m);
                        }}>
                        Izņemt
                      </Button>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {bans.length > 0 && (
        <section aria-labelledby="aizliegti">
          <h3 id="aizliegti" className="mb-2 text-sm font-semibold text-muted">
            Aizliegts ienākt ({bans.length})
          </h3>
          <ul className="space-y-1">
            {bans.map((b) => (
              <li key={b.user_id} className="flex flex-wrap items-center gap-2 rounded-[12px] bg-raised p-2">
                <span className="min-w-0 flex-1 truncate font-medium">{b.username}</span>
                <Button size="sm" variant="onRaised" disabled={pending} onClick={() => run(`unban-${b.user_id}`, () => unbanMember({ clubId, userId: b.user_id }))}>
                  {busy === `unban-${b.user_id}` ? "Atļauju" : "Atļaut ienākt"}
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <Sheet open={removing !== null} onClose={() => setRemoving(null)} title={`Izņemt ${removing?.username ?? ""} no grupas?`}>
        <div className="space-y-3 pb-4">
          {error && (
            <p role="alert" className="text-sm text-[var(--kirsis-ink)]">
              {error}
            </p>
          )}
          <p>Viņa ziņas paliks. Privātās grupas ielūguma kods nomainīsies pats.</p>
          <label className="flex min-h-11 cursor-pointer items-center gap-3">
            <input type="checkbox" checked={ban} onChange={(e) => setBan(e.target.checked)} className="size-5 accent-[var(--accent)]" />
            <span>Neļaut ienākt atkal</span>
          </label>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="danger"
              disabled={pending}
              onClick={() => removing && run(`rm-${removing.user_id}`, () => removeMember({ clubId, userId: removing.user_id, ban }), () => setRemoving(null))}
            >
              {pending ? "Izņemu" : "Izņemt"}
            </Button>
            <Button variant="secondary" onClick={() => setRemoving(null)}>
              Atcelt
            </Button>
          </div>
        </div>
      </Sheet>
      <Sheet open={banning !== null} onClose={() => setBanning(null)} title={`Aizliegt ${banning?.username ?? ""} ienākt?`}>
        <div className="space-y-3 pb-4">
          {error && (
            <p role="alert" className="text-sm text-[var(--kirsis-ink)]">
              {error}
            </p>
          )}
          <p>{'Pieteikums pazudīs. Ne ar pieteikumu, ne ar ielūguma kodu šajā grupā viņš vairs netiks. To var atcelt sarakstā "Aizliegts ienākt".'}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="danger"
              disabled={pending}
              onClick={() => banning && run(`ban-${banning.user_id}`, () => banApplicant({ clubId, userId: banning.user_id }), () => setBanning(null))}
            >
              {pending ? "Aizliedzu" : "Aizliegt ienākt"}
            </Button>
            <Button variant="secondary" onClick={() => setBanning(null)}>
              Atcelt
            </Button>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
