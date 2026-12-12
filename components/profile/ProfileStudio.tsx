"use client";

import Link from "next/link";
import { useCallback, useState, useTransition } from "react";
import { ArrowLeft, Desktop, DeviceMobile, Lock } from "@phosphor-icons/react";
import { AvatarEditor } from "@/components/avatar/AvatarEditor";
import { CoverEditor } from "@/components/cover/CoverEditor";
import { COVER_COLORS, type CoverItem } from "@/components/cover/LaptopCover";
import { ProfileCardBody, ProfileDetailBody } from "@/components/profile/ProfileViews";
import { Button } from "@/components/ui/Button";
import type { StickerArt } from "@/components/ui/Sticker";
import { updateProfile } from "@/lib/actions/profile";
import type { ProfileDetailData } from "@/lib/profile-card/types";
import { COVER_BGS, type CoverBg } from "@/lib/types";
import { cx } from "@/lib/cx";

const PLUS_BGS: CoverBg[] = ["oglis", "plume"];
const BIO_MAX = 160;
type Device = "dators" | "telefons";

interface ProfileStudioProps {
  initial: ProfileDetailData;
  owned: Array<StickerArt & { id: string }>;
  isPlus: boolean;
}

function DeviceToggle({ device, onChange }: { device: Device; onChange: (d: Device) => void }) {
  const options: Array<{ id: Device; label: string; icon: typeof Desktop }> = [
    { id: "dators", label: "Dators", icon: Desktop },
    { id: "telefons", label: "Telefons", icon: DeviceMobile },
  ];
  return (
    <div role="group" aria-label="Priekšskatījums" className="hidden rounded-[12px] bg-raised p-1 lg:flex">
      {options.map(({ id, label, icon: Icon }) => (
        <button
          key={id}
          aria-pressed={device === id}
          onClick={() => onChange(id)}
          className={cx(
            "flex min-h-11 items-center gap-1.5 rounded-[8px] px-3 text-sm font-semibold",
            device === id ? "bg-surface text-text shadow-sm" : "text-muted hover:text-text",
          )}
        >
          <Icon weight="fill" size={16} aria-hidden />
          {label}
        </button>
      ))}
    </div>
  );
}

// Priekšskatījums tieši tādā izskatā, kādā citi redz kartīti un logu. Telefonā rāmis ir 390 px.
function Preview({ data, device }: { data: ProfileDetailData; device: Device }) {
  const phone = device === "telefons";
  return (
    <div
      data-preview={device}
      className={cx("mx-auto overflow-hidden rounded-[20px] bg-bg", phone ? "w-[390px] max-w-full" : "w-full max-w-[760px]")}
    >
      <div className={cx("space-y-4 p-4", !phone && "xl:grid xl:grid-cols-[320px_1fr] xl:items-start xl:gap-4 xl:space-y-0")}>
        <div>
          <p className="mb-2 text-xs font-semibold text-muted">Kartīte pēc klikšķa uz vārda</p>
          <div className="rounded-[20px] bg-surface p-4 shadow-[var(--shadow-float)]">
            <ProfileCardBody data={data} />
          </div>
        </div>
        <div className="min-w-0">
          <p className="mb-2 text-xs font-semibold text-muted">Logs pēc klikšķa uz bildes</p>
          <div className="max-h-[70vh] overflow-y-auto rounded-[20px] bg-surface p-4 thin-scroll">
            <ProfileDetailBody data={data} />
          </div>
        </div>
      </div>
    </div>
  );
}

// Sava profila labošana pilnā ekrānā ar dzīvu priekšskatījumu (BACKLOG punkts 25).
export function ProfileStudio({ initial, owned, isPlus }: ProfileStudioProps) {
  const [bg, setBg] = useState(initial.coverBg);
  const [bio, setBio] = useState(initial.bio ?? "");
  const [cover, setCover] = useState<CoverItem[]>(initial.cover);
  const [device, setDevice] = useState<Device>("dators");
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const onCoverChange = useCallback((items: CoverItem[]) => setCover(items), []);

  const save = (nextBg: CoverBg, nextBio: string) =>
    start(async () => {
      const res = await updateProfile({ bio: nextBio, cover_bg: nextBg });
      setMessage(res.ok ? { ok: true, text: "Saglabāts." } : { ok: false, text: res.error ?? "Neizdevās saglabāt. Pamēģini vēlreiz." });
      if (!res.ok) setBg(initial.coverBg);
    });

  const preview: ProfileDetailData = { ...initial, bio: bio.trim() || null, coverBg: bg, cover };

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-bg">
      <header className="flex flex-wrap items-center gap-3 border-b border-line/50 px-3 py-2.5 md:px-5">
        <Link
          href={`/u/${initial.username}`}
          className="flex min-h-11 items-center gap-1.5 rounded-[12px] px-2 font-semibold text-muted hover:bg-raised hover:text-text"
        >
          <ArrowLeft weight="bold" size={18} aria-hidden /> Gatavs
        </Link>
        <h1 className="font-display text-lg font-bold">Profila labošana</h1>
        <span className="flex-1" />
        <DeviceToggle device={device} onChange={setDevice} />
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
        <section aria-label="Profila lauki" className="space-y-6 p-4 lg:w-[440px] lg:shrink-0 lg:overflow-y-auto lg:p-6 thin-scroll">
          <div className="flex items-center gap-4">
            <AvatarEditor userId={initial.id} name={initial.username} src={initial.avatarUrl} stickers={owned} />
            <p className="text-sm text-muted">Bilde mainās uzreiz visur, arī priekšskatījumā.</p>
          </div>

          <div className="space-y-2">
            <label htmlFor="studio-bio" className="block text-sm font-semibold">
              Par sevi (līdz {BIO_MAX} zīmēm)
            </label>
            <textarea
              id="studio-bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={BIO_MAX}
              rows={3}
              className="w-full resize-none rounded-[12px] bg-raised px-3 py-2.5 outline-none focus:ring-2 focus:ring-accent"
              placeholder="Taisu Discord botus un spēles Godot"
            />
            <div className="flex items-center gap-3">
              <Button variant="secondary" onClick={() => save(bg, bio)} disabled={pending}>
                Saglabāt aprakstu
              </Button>
              <span className="text-xs text-muted">
                {bio.length}/{BIO_MAX}
              </span>
            </div>
            {message && (
              <p role="status" className={cx("text-sm font-medium", message.ok ? "text-[var(--zale-ink)]" : "text-[var(--kirsis-ink)]")}>
                {message.text}
              </p>
            )}
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Vāka krāsa</legend>
            <div className="flex flex-wrap gap-2">
              {COVER_BGS.map((c) => {
                const locked = PLUS_BGS.includes(c) && !isPlus;
                return (
                  <button
                    key={c}
                    onClick={() => {
                      if (locked) return;
                      setBg(c);
                      save(c, bio);
                    }}
                    disabled={pending || locked}
                    aria-pressed={bg === c}
                    aria-label={locked ? `${c}, tikai Vaibo+` : c}
                    title={locked ? "Vaibo+" : c}
                    className={cx(
                      "grid size-11 place-items-center rounded-[12px] ring-offset-2 ring-offset-bg disabled:cursor-not-allowed",
                      bg === c && "ring-2 ring-text",
                    )}
                    style={{ background: COVER_COLORS[c] }}
                  >
                    {locked && <Lock weight="fill" size={16} className="text-white" aria-hidden />}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <div>
            <h2 className="mb-2 text-sm font-semibold">Vāks</h2>
            <CoverEditor initial={initial.cover} owned={owned} bg={bg} onChange={onCoverChange} />
          </div>
        </section>

        <section aria-label="Priekšskatījums" className="min-w-0 flex-1 border-line/50 bg-surface/40 p-4 lg:overflow-y-auto lg:border-l lg:p-6 thin-scroll">
          <Preview data={preview} device={device} />
        </section>
      </div>
    </div>
  );
}
