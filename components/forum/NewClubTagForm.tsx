"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { DeleteClubTagButton } from "@/components/forum/DeleteClubTagButton";
import { createClubTag } from "@/lib/actions/forum";
import type { AdminTagClub } from "@/lib/data/forum";
import { cx } from "@/lib/cx";

const field = "w-full min-h-11 rounded-[12px] bg-raised px-3 text-sm outline-none focus:ring-2 focus:ring-accent";
const MAX_TAGS_PER_CLUB = 3;

// Grupas administrators pārvalda savas grupas birkas: dzēš (rpc_delete_club_tag) un veido jaunu (rpc_create_club_tag, līdz 3 grupai).
export function NewClubTagForm({ clubs, className = "mt-3 border-t border-line/50 pt-3" }: { clubs: AdminTagClub[]; className?: string }) {
  const router = useRouter();
  const [clubId, setClubId] = useState(clubs[0]?.id ?? "");
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const club = clubs.find((c) => c.id === clubId) ?? clubs[0];
  const isFull = (club?.tags.length ?? 0) >= MAX_TAGS_PER_CLUB;

  return (
    <details className={className}>
      <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold text-accent-ink lg:min-h-9">Pārvaldīt birkas</summary>
      {clubs.length > 1 && (
        <label className="mt-2 block text-xs font-medium">
          Grupa
          <select
            value={clubId}
            onChange={(e) => {
              setClubId(e.target.value);
              setMessage(null);
            }}
            className={cx(field, "mt-1")}
          >
            {clubs.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      )}
      {club && (
        <ul aria-label={`${club.name} birkas`} className="mt-2 space-y-1">
          {club.tags.map((t) => (
            <li key={t.id} className="flex items-center justify-between gap-2 rounded-[8px] bg-raised pl-3 text-sm">
              <span className="min-w-0 truncate" title={`#${t.slug} ${t.name}`}>
                <span className="font-medium">#{t.slug}</span> <span className="text-muted">{t.name}</span>
              </span>
              <DeleteClubTagButton tag={t} isLast={club.tags.length <= 1} onDeleted={() => setMessage(null)} />
            </li>
          ))}
        </ul>
      )}
      {club && club.tags.length <= 1 && <p className="mt-2 text-xs text-muted">Vismaz vienai birkai jāpaliek.</p>}
      {isFull ? (
        <p className="mt-2 text-xs text-muted">Grupai jau ir 3 birkas. Lai izveidotu jaunu, izdzēs kādu.</p>
      ) : (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            start(async () => {
              const res = await createClubTag({ clubId: club?.id ?? clubId, slug, name });
              if (!res.ok) return setMessage({ ok: false, text: res.error ?? "Birka netika izveidota. Pamēģini vēlreiz." });
              setMessage({ ok: true, text: `Birka #${slug} izveidota.` });
              setSlug("");
              setName("");
              router.refresh();
            });
          }}
        >
          <label className="block text-xs font-medium">
            Birka bez #
            <input
              value={slug}
              onChange={(e) => setSlug(e.target.value.toLowerCase())}
              pattern="[a-z0-9-]{2,30}"
              maxLength={30}
              required
              placeholder="gamejam"
              className={cx(field, "mt-1")}
            />
          </label>
          <label className="block text-xs font-medium">
            Nosaukums
            <input value={name} onChange={(e) => setName(e.target.value)} maxLength={30} required placeholder="Game Jam" className={cx(field, "mt-1")} />
          </label>
          <p className="text-xs text-muted">Mazie burti, cipari un defise. Grupai līdz 3 birkām.</p>
          <Button type="submit" size="sm" disabled={pending} className="w-full">
            {pending ? "Saglabāju" : "Izveidot birku"}
          </Button>
        </form>
      )}
      {message && (
        <p role={message.ok ? "status" : "alert"} className={cx("mt-2 text-xs", message.ok ? "text-[var(--zale-ink)]" : "text-[var(--kirsis-ink)]")}>
          {message.text}
        </p>
      )}
    </details>
  );
}
