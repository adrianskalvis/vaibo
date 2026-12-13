"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { createClubTag } from "@/lib/actions/forum";
import { cx } from "@/lib/cx";

const field = "w-full min-h-11 rounded-[12px] bg-raised px-3 text-sm outline-none focus:ring-2 focus:ring-accent";

// Grupas administrators veido jaunu birku savai grupai (rpc_create_club_tag, līdz 3 grupai).
export function NewClubTagForm({ clubs }: { clubs: Array<{ id: string; name: string }> }) {
  const router = useRouter();
  const [clubId, setClubId] = useState(clubs[0]?.id ?? "");
  const [slug, setSlug] = useState("");
  const [name, setName] = useState("");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  return (
    <details className="mt-3 border-t border-line/50 pt-3">
      <summary className="min-h-9 cursor-pointer content-center text-sm font-semibold text-accent-ink">Jauna grupas birka</summary>
      <form
        className="mt-2 space-y-2"
        onSubmit={(e) => {
          e.preventDefault();
          start(async () => {
            const res = await createClubTag({ clubId, slug, name });
            if (!res.ok) return setMessage({ ok: false, text: res.error ?? "Birka netika izveidota. Pamēģini vēlreiz." });
            setMessage({ ok: true, text: `Birka #${slug} izveidota.` });
            setSlug("");
            setName("");
            router.refresh();
          });
        }}
      >
        {clubs.length > 1 && (
          <label className="block text-xs font-medium">
            Grupa
            <select value={clubId} onChange={(e) => setClubId(e.target.value)} className={cx(field, "mt-1")}>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="block text-xs font-medium">
          Birka adresē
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
        {message && (
          <p role={message.ok ? "status" : "alert"} className={cx("text-xs", message.ok ? "text-[var(--zale-ink)]" : "text-[var(--kirsis-ink)]")}>
            {message.text}
          </p>
        )}
      </form>
    </details>
  );
}
