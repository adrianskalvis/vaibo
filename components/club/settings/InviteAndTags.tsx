"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { DeleteClubTagButton } from "@/components/forum/DeleteClubTagButton";
import { renameClubTag, rotateInvite } from "@/lib/actions/club-settings";
import type { SettingsTag } from "@/lib/data/club-settings";

// Ielūguma kods ar kopēšanu un nomaiņu. Galvenajai grupai koda nav, tajā ir visi.
export function InviteCodeCard({ clubId, initialCode }: { clubId: string; initialCode: string | null }) {
  const [code, setCode] = useState(initialCode);
  const [note, setNote] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const copy = async () => {
    if (!code) return;
    try {
      await navigator.clipboard.writeText(code);
      setNote("Nokopēts.");
    } catch {
      setNote("Neizdevās nokopēt. Iezīmē kodu un nokopē ar roku.");
    }
  };

  const rotate = () => {
    setNote(null);
    start(async () => {
      const res = await rotateInvite(clubId);
      if (!res.ok) return setNote(res.error ?? "Neizdevās. Pamēģini vēlreiz.");
      setCode(res.data?.code ?? null);
      setNote("Jauns kods gatavs. Vecais vairs neder.");
    });
  };

  return (
    <div className="space-y-3">
      {code ? (
        <p className="flex flex-wrap items-center gap-2">
          <code data-testid="invite-code" className="rounded-[8px] bg-raised px-3 py-2 font-mono text-[15px]">
            {code}
          </code>
          <Button size="sm" variant="secondary" onClick={copy}>
            Kopēt
          </Button>
        </p>
      ) : (
        <p className="text-sm text-muted">Kodu redz tikai grupas biedri. Nomaini to, un jauno redzēsi šeit.</p>
      )}
      <Button size="sm" variant="secondary" onClick={rotate} disabled={pending}>
        {pending ? "Mainu" : "Nomainīt kodu"}
      </Button>
      {note && (
        <p role="status" className="text-sm text-muted">
          {note}
        </p>
      )}
    </div>
  );
}

// Grupas birkas forumā: pārdēvēt un dzēst (pēdējo dzēst nevar). Jaunu birku veido forumā, kur tā uzreiz redzama.
export function TagManager({ tags, forumHref }: { tags: SettingsTag[]; forumHref: string | undefined }) {
  return (
    <div className="space-y-2">
      <ul className="space-y-1">
        {tags.map((t) => (
          <TagRow key={t.id} tag={t} isLast={tags.length === 1} />
        ))}
      </ul>
      {forumHref && (
        <a href={forumHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-ink hover:underline">
          Atvērt forumu ar grupas birku
        </a>
      )}
    </div>
  );
}

function TagRow({ tag, isLast }: { tag: SettingsTag; isLast: boolean }) {
  const router = useRouter();
  const [name, setName] = useState(tag.name);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [pending, start] = useTransition();
  const changed = name.trim() !== tag.name;

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaved(false);
    start(async () => {
      const res = await renameClubTag({ tagId: tag.id, name });
      if (!res.ok) return setError(res.error ?? "Birka netika pārdēvēta. Pamēģini vēlreiz.");
      setSaved(true);
      router.refresh();
    });
  };

  return (
    <li className="rounded-[12px] bg-raised p-2">
      <form onSubmit={save} className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-sm font-semibold">#{tag.slug}</span>
        <label className="min-w-40 flex-1">
          <span className="sr-only">Birkas #{tag.slug} nosaukums</span>
          <input
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              setSaved(false);
            }}
            maxLength={30}
            className="min-h-11 w-full rounded-[8px] bg-bg px-3 outline-none focus:ring-2 focus:ring-accent-ink"
          />
        </label>
        <Button size="sm" type="submit" disabled={pending || !changed}>
          {pending ? "Pārdēvēju" : "Pārdēvēt"}
        </Button>
        <DeleteClubTagButton tag={tag} isLast={isLast} />
      </form>
      {error && (
        <p role="alert" className="mt-1 text-sm text-[var(--kirsis-ink)]">
          {error}
        </p>
      )}
      {saved && !changed && (
        <p role="status" className="mt-1 text-sm text-muted">
          Pārdēvēts.
        </p>
      )}
    </li>
  );
}
