"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check } from "@phosphor-icons/react";
import { Button } from "@/components/ui/Button";
import { updateClub } from "@/lib/actions/club-settings";
import { CLUB_COLORS, type ClubColor, type Visibility } from "@/lib/types";
import { cx } from "@/lib/cx";

const COLOR_NAMES: Record<ClubColor, string> = { zale: "Zāle", kirsis: "Ķirsis", saule: "Saule", debess: "Debess", plume: "Plūme" };
const field = "min-h-12 w-full rounded-[12px] bg-bg px-4 outline-none focus:ring-2 focus:ring-accent-ink";

interface ClubDetailsFormProps {
  club: { id: string; name: string; description: string | null; color: ClubColor; visibility: Visibility };
  // Klase vienmēr privāta (guard_club_kind), galvenā grupa vienmēr publiska.
  visibilityLocked: string | null;
}

// Grupas nosaukums, apraksts, krāsa un redzamība. Saglabā grupas administrators (edit_club politika).
export function ClubDetailsForm({ club, visibilityLocked }: ClubDetailsFormProps) {
  const router = useRouter();
  const [name, setName] = useState(club.name);
  const [description, setDescription] = useState(club.description ?? "");
  const [color, setColor] = useState<ClubColor>(club.color);
  const [visibility, setVisibility] = useState<Visibility>(club.visibility);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setMessage(null);
    start(async () => {
      const res = await updateClub({ clubId: club.id, name, description, color, visibility });
      setMessage(res.ok ? { ok: true, text: "Saglabāts." } : { ok: false, text: res.error ?? "Neizdevās. Pamēģini vēlreiz." });
      if (res.ok) router.refresh();
    });
  };

  return (
    <form onSubmit={save} className="space-y-4" data-color={color}>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">Nosaukums</span>
        <input className={field} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} required />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">Apraksts</span>
        <textarea
          className={cx(field, "min-h-24 py-3")}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={200}
        />
      </label>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">Krāsa</legend>
        <div className="flex flex-wrap gap-2">
          {CLUB_COLORS.map((c) => (
            <button
              type="button"
              key={c}
              data-color={c}
              onClick={() => setColor(c)}
              aria-pressed={color === c}
              className={cx("flex min-h-11 items-center gap-2 rounded-[12px] bg-raised px-3 text-sm font-medium", color === c && "ring-2 ring-accent-ink")}
            >
              <span className="size-4 rounded-full bg-accent" aria-hidden />
              {COLOR_NAMES[c]}
              {color === c && <Check weight="bold" size={14} aria-hidden />}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">Kas var ienākt</legend>
        {visibilityLocked ? (
          <p className="text-sm text-muted">{visibilityLocked}</p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            {(["public", "private"] as const).map((v) => (
              <button
                type="button"
                key={v}
                onClick={() => setVisibility(v)}
                aria-pressed={visibility === v}
                className={cx("rounded-[12px] bg-raised p-3 text-left", visibility === v && "ring-2 ring-accent-ink")}
              >
                <span className="flex items-center gap-1.5 font-semibold">
                  {visibility === v && <Check weight="bold" size={14} aria-hidden />}
                  {v === "public" ? "Jebkurš" : "Tikai ar pieteikumu"}
                </span>
                <span className="text-xs text-muted">
                  {v === "public" ? "Ienāk uzreiz, bez apstiprinājuma" : "Pieteikumu apstiprina kapteinis"}
                </span>
              </button>
            ))}
          </div>
        )}
      </fieldset>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saglabāju" : "Saglabāt"}
        </Button>
        {message && (
          <p role={message.ok ? "status" : "alert"} className={cx("text-sm", message.ok ? "text-muted" : "text-[var(--kirsis-ink)]")}>
            {message.text}
          </p>
        )}
      </div>
    </form>
  );
}
