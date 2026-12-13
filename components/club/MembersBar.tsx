"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChalkboardTeacher, Crown } from "@phosphor-icons/react";
import { Avatar } from "@/components/ui/Avatar";
import { UserLink } from "@/components/profile/UserLink";
import { useBrowserClient } from "@/lib/supabase/client";
import { cx } from "@/lib/cx";

export interface MemberItem {
  user_id: string;
  username: string;
  avatar_url: string | null;
  role: "member" | "admin";
  is_plus: boolean;
}

// Labajā malā biedri. Kas ir tiešsaistē, nāk no Realtime klātbūtnes.
// Klasē administratori ir skolotāji: cita nozīmīte un virsraksts (BACKLOG punkts 13).
export function MembersBar({ clubId, members, meId, isClass = false }: { clubId: string; members: MemberItem[]; meId: string | null; isClass?: boolean }) {
  const [online, setOnline] = useState<Set<string>>(new Set());

  const sb = useBrowserClient();
  useEffect(() => {
    if (!meId || !sb) return;
    const channel = sb.channel(`presence:club:${clubId}`, { config: { presence: { key: meId } } });
    channel
      .on("presence", { event: "sync" }, () => setOnline(new Set(Object.keys(channel.presenceState()))))
      .subscribe(async (status: string) => {
        if (status === "SUBSCRIBED") await channel.track({ at: Date.now() });
      });
    return () => {
      sb.removeChannel(channel);
    };
  }, [sb, clubId, meId]);

  const groups = useMemo(() => {
    const captains = members.filter((m) => m.role === "admin");
    const rest = members.filter((m) => m.role !== "admin");
    const on = rest.filter((m) => online.has(m.user_id));
    const off = rest.filter((m) => !online.has(m.user_id));
    return [
      { title: isClass ? `Skolotāji (${captains.length}/5)` : `Kapteiņi (${captains.length}/5)`, items: captains },
      { title: `Tiešsaistē (${on.length})`, items: on },
      { title: `Pārējie (${off.length})`, items: off },
    ].filter((g) => g.items.length > 0);
  }, [members, online, isClass]);

  if (members.length === 0) {
    return (
      <div className="space-y-3 p-4 text-sm">
        <p className="text-muted">Biedru sarakstu redz tie, kas ir iekšā.</p>
        <Link href="/ienakt" className="inline-flex min-h-11 items-center rounded-[12px] bg-accent px-4 font-semibold text-on-color">
          Ienākt
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5 p-3">
      {groups.map((group) => (
        <section key={group.title}>
          <h2 className="mb-1.5 px-2 text-xs font-semibold text-muted">{group.title}</h2>
          <ul className="space-y-0.5">
            {group.items.map((m) => {
              const isOnline = online.has(m.user_id);
              return (
                <li key={m.user_id}>
                  <UserLink username={m.username} className="flex min-h-11 items-center gap-2.5 rounded-[8px] px-2 hover:bg-raised">
                    <span className="relative">
                      <Avatar name={m.username} src={m.avatar_url} userId={m.user_id} size={32} className={isOnline ? "" : "opacity-60"} />
                      {isOnline && (
                        <span className="absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-surface bg-zale" aria-label="tiešsaistē" />
                      )}
                    </span>
                    <span className={cx("truncate text-sm font-medium", m.is_plus && "text-accent-ink", !isOnline && "text-muted")}>
                      {m.username}
                    </span>
                    {m.role === "admin" && isClass && (
                      <ChalkboardTeacher weight="fill" size={14} className="shrink-0 text-[var(--debess-ink)]" aria-label="skolotājs" />
                    )}
                    {m.role === "admin" && !isClass && <Crown weight="fill" size={14} className="shrink-0 text-[var(--saule-ink)]" aria-label="kapteinis" />}
                  </UserLink>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
