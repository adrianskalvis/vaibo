"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { PencilSimple } from "@phosphor-icons/react";
import { LaptopCover, COVER_COLORS, type CoverItem } from "@/components/cover/LaptopCover";
import { CoverEditor } from "@/components/cover/CoverEditor";
import { Button } from "@/components/ui/Button";
import type { StickerArt } from "@/components/ui/Sticker";
import { updateProfile } from "@/lib/actions/profile";
import { COVER_BGS, type CoverBg } from "@/lib/types";
import { cx } from "@/lib/cx";

const PLUS_BGS: CoverBg[] = ["oglis", "plume"];

interface ProfileEditProps {
  cover: CoverItem[];
  owned: Array<StickerArt & { id: string }>;
  bg: CoverBg;
  bio: string;
  isPlus: boolean;
}

export function ProfileEdit({ cover, owned, bg: initialBg, bio: initialBio, isPlus }: ProfileEditProps) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [bg, setBg] = useState(initialBg);
  const [bio, setBio] = useState(initialBio);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (!editing) {
    return (
      <div className="space-y-3">
        <LaptopCover items={cover} bg={initialBg} label={`Tavs vāks ar ${cover.length} uzlīmēm`} />
        <Button variant="secondary" onClick={() => setEditing(true)}>
          <PencilSimple weight="fill" size={16} aria-hidden />
          Mainīt vāku
        </Button>
      </div>
    );
  }

  const saveMeta = (nextBg: CoverBg) => {
    setBg(nextBg);
    start(async () => {
      const res = await updateProfile({ bio, cover_bg: nextBg });
      if (!res.ok) {
        setError(res.error ?? "Neizdevās.");
        setBg(bg);
      } else setError(null);
    });
  };

  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-2 text-sm font-semibold">Vāka krāsa</legend>
        <div className="flex flex-wrap gap-2">
          {COVER_BGS.map((c) => {
            const locked = PLUS_BGS.includes(c) && !isPlus;
            return (
              <button
                key={c}
                onClick={() => !locked && saveMeta(c)}
                disabled={pending || locked}
                aria-pressed={bg === c}
                aria-label={locked ? `${c}, tikai Vaibo+` : c}
                title={locked ? "Vaibo+" : c}
                className={cx("size-11 rounded-[12px] ring-offset-2 ring-offset-bg disabled:cursor-not-allowed", bg === c && "ring-2 ring-text", locked && "opacity-40")}
                style={{ background: COVER_COLORS[c] }}
              />
            );
          })}
        </div>
      </fieldset>
      <CoverEditor initial={cover} owned={owned} bg={bg} onSaved={() => router.refresh()} />
      <div className="space-y-2">
        <label htmlFor="bio" className="block text-sm font-semibold">
          Par sevi (līdz 160 zīmēm)
        </label>
        <div className="flex gap-2">
          <input
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={160}
            className="min-h-11 min-w-0 flex-1 rounded-[12px] bg-raised px-3 outline-none focus:ring-2 focus:ring-accent"
            placeholder="Taisu Discord botus un spēlē Godot"
          />
          <Button variant="secondary" onClick={() => saveMeta(bg)} disabled={pending}>
            Saglabāt
          </Button>
        </div>
        {error && (
          <p className="text-sm text-[var(--kirsis-ink)]" role="alert">
            {error}
          </p>
        )}
      </div>
      <Button
        variant="ghost"
        onClick={() => {
          setEditing(false);
          router.refresh();
        }}
      >
        Gatavs
      </Button>
    </div>
  );
}
