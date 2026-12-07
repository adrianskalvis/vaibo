"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { createClub } from "@/lib/actions/clubs";
import { CLUB_COLORS, type ClubColor } from "@/lib/types";
import { cx } from "@/lib/cx";

const COLOR_NAMES: Record<ClubColor, string> = { zale: "Zāle", kirsis: "Ķirsis", saule: "Saule", debess: "Debess", plume: "Plūme" };
const field = "min-h-12 w-full rounded-[12px] bg-surface px-4 outline-none focus:ring-2 focus:ring-accent";

export function NewClubForm() {
  const [state, action, pending] = useActionState(createClub, null);
  const [color, setColor] = useState<ClubColor>("zale");
  const [visibility, setVisibility] = useState<"public" | "private">("public");

  return (
    <form action={action} className="space-y-5" data-color={color}>
      <div>
        <label htmlFor="c-name" className="mb-1.5 block text-sm font-semibold">
          Nosaukums
        </label>
        <input id="c-name" name="name" required minLength={3} maxLength={40} className={field} placeholder="DP2-1 kurss" />
      </div>
      <div>
        <label htmlFor="c-desc" className="mb-1.5 block text-sm font-semibold">
          Viens teikums par grupu
        </label>
        <input id="c-desc" name="description" maxLength={200} className={field} placeholder="Kursa biedri, mājasdarbi un hakatoni" />
      </div>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">Krāsa</legend>
        <input type="hidden" name="color" value={color} />
        <div className="flex flex-wrap gap-2">
          {CLUB_COLORS.map((c) => (
            <button
              type="button"
              key={c}
              data-color={c}
              onClick={() => setColor(c)}
              aria-pressed={color === c}
              className={cx("min-h-11 rounded-[12px] bg-accent px-4 text-sm font-semibold text-on-color ring-offset-2 ring-offset-bg", color === c && "ring-2 ring-text")}
            >
              {COLOR_NAMES[c]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">Kas redz saturu</legend>
        <input type="hidden" name="visibility" value={visibility} />
        <div className="grid grid-cols-2 gap-2">
          {(["public", "private"] as const).map((v) => (
            <button
              type="button"
              key={v}
              onClick={() => setVisibility(v)}
              aria-pressed={visibility === v}
              className={cx("rounded-[12px] p-4 text-left", visibility === v ? "bg-raised ring-2 ring-accent" : "bg-surface")}
            >
              <span className="block font-semibold">{v === "public" ? "Publiska" : "Privāta"}</span>
              <span className="text-xs text-muted">{v === "public" ? "Forumu lasa visi, iekšā ar vienu klikšķi" : "Tikai ar ielūgumu vai tavu apstiprinājumu"}</span>
            </button>
          ))}
        </div>
      </fieldset>
      {state && !state.ok && (
        <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Veidoju" : "Izveidot grupu"}
      </Button>
    </form>
  );
}
