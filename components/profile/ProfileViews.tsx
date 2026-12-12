"use client";

import Link from "next/link";
import { ChalkboardTeacher, Check, Crown, GameController, PencilSimple, ShieldCheck, Sparkle, UserPlus } from "@phosphor-icons/react";
import { useState, useTransition, type ReactNode } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button, ButtonLink } from "@/components/ui/Button";
import { LaptopCover } from "@/components/cover/LaptopCover";
import { ReportButton } from "@/components/ReportButton";
import { useOnline } from "@/components/presence/OnlinePresence";
import { respondFriendRequest, sendFriendRequest } from "@/lib/actions/friends";
import { joinedLabel, roleLabel, type ProfileCardData, type ProfileDetailData } from "@/lib/profile-card/types";
import { stickerSrc } from "@/lib/stickers";
import { cx } from "@/lib/cx";

function Status({ data }: { data: ProfileCardData }) {
  const online = useOnline();
  const isOnline = data.isMe || online.has(data.id);
  return (
    <p className="flex items-center gap-1.5 text-sm text-muted">
      <span className={cx("size-2.5 rounded-full", isOnline ? "bg-zale" : "bg-line")} aria-hidden />
      {isOnline ? "Tiešsaistē" : "Nav tiešsaistē"}
    </p>
  );
}

function Chip({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cx("inline-flex items-center gap-1 rounded-[8px] px-2 py-0.5 text-xs font-semibold", className)}>{children}</span>;
}

// Loma grupā, Vaibo+, administrators un līmenis kā mazas zīmes zem vārda.
function Chips({ data }: { data: ProfileCardData }) {
  const role = roleLabel(data.club);
  return (
    <div className="flex flex-wrap gap-1.5">
      {role && (
        <Chip className="bg-raised text-text">
          {data.club?.role === "admin" &&
            (data.club.isClass ? (
              <ChalkboardTeacher weight="fill" size={12} className="text-[var(--debess-ink)]" aria-hidden />
            ) : (
              <Crown weight="fill" size={12} className="text-[var(--saule-ink)]" aria-hidden />
            ))}
          {role}
        </Chip>
      )}
      {data.isPlus && (
        <Chip className="bg-plume text-on-color">
          <Sparkle weight="fill" size={12} aria-hidden /> Vaibo+
        </Chip>
      )}
      {data.isAdmin && (
        <Chip className="bg-raised text-text">
          <ShieldCheck weight="fill" size={12} className="text-[var(--debess-ink)]" aria-hidden /> Vaibo administrators
        </Chip>
      )}
      <Chip className="bg-raised text-text">{data.level}. līmenis</Chip>
    </div>
  );
}

function Badges({ data }: { data: ProfileCardData }) {
  if (data.badges.length === 0) return null;
  return (
    <ul aria-label="Nozīmītes" className="flex gap-1.5">
      {data.badges.map((b) => (
        <li key={b.slug} title={b.name} className="grid size-10 place-items-center rounded-[8px] bg-raised">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={stickerSrc(b)} alt={b.name} width={32} height={32} className="size-8 sticker-shadow" />
        </li>
      ))}
    </ul>
  );
}

// Pogas "Pievienot draugu" un "Rakstīt". Savā kartītē: "Labot profilu".
function CardActions({ data, onChanged }: { data: ProfileCardData; onChanged: () => void }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);

  if (data.isMe) {
    return (
      <ButtonLink href="/profils" size="sm" variant="secondary" className="w-full">
        <PencilSimple weight="fill" size={16} aria-hidden /> Labot profilu
      </ButtonLink>
    );
  }
  if (data.relation === "blocked") return <p className="text-sm text-muted">Tu šo lietotāju bloķēji. Atbloķēt var profila lapā.</p>;

  const run = (action: () => Promise<{ ok: boolean; error?: string | null }>) =>
    start(async () => {
      setError(null);
      const res = await action();
      if (!res.ok) setError(res.error ?? "Neizdevās. Pamēģini vēlreiz.");
      else onChanged();
    });

  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-2">
        {data.relation === "none" && (
          <Button size="sm" disabled={pending} onClick={() => run(() => sendFriendRequest(data.id))}>
            <UserPlus weight="bold" size={16} aria-hidden /> Pievienot draugu
          </Button>
        )}
        {data.relation === "pending_out" && (
          <span className="flex min-h-11 items-center justify-center rounded-[12px] bg-raised px-2 text-center text-sm font-semibold text-muted md:min-h-9">
            Pieprasījums nosūtīts
          </span>
        )}
        {data.relation === "pending_in" && (
          <Button size="sm" disabled={pending} onClick={() => run(() => respondFriendRequest(data.id, true))}>
            <Check weight="bold" size={16} aria-hidden /> Pieņemt draugu
          </Button>
        )}
        {data.relation === "friends" && (
          <span className="flex min-h-11 items-center justify-center gap-1 rounded-[12px] bg-raised px-2 text-sm font-semibold text-[var(--zale-ink)] md:min-h-9">
            <Check weight="bold" size={16} aria-hidden /> Draugi
          </span>
        )}
        <Button size="sm" variant="secondary" disabled title="Privātās ziņas starp draugiem būs drīz">
          Rakstīt (drīz)
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm font-medium text-[var(--kirsis-ink)]">
          {error}
        </p>
      )}
    </div>
  );
}

interface CardBodyProps {
  data: ProfileCardData;
  onOpenDetail?: () => void;
  onChanged?: () => void;
}

// 1. solis: mazā kartīte. Klikšķis uz bildes atver vidējo logu.
export function ProfileCardBody({ data, onOpenDetail, onChanged = () => {} }: CardBodyProps) {
  const avatar = <Avatar name={data.username} src={data.avatarUrl} userId={data.id} size={72} />;
  return (
    <div className="space-y-3">
      <div className="flex items-center gap-3">
        {onOpenDetail ? (
          <button
            onClick={onOpenDetail}
            className="shrink-0 rounded-full transition-transform hover:scale-105 active:scale-95"
            aria-label={`Atvērt ${data.username} profila logu`}
          >
            {avatar}
          </button>
        ) : (
          avatar
        )}
        <div className="min-w-0 flex-1">
          <p className={cx("truncate font-display text-xl font-extrabold", data.isPlus && "text-[var(--plume-ink)]")}>{data.username}</p>
          <Status data={data} />
        </div>
      </div>
      <Chips data={data} />
      {data.bio && <p className="text-sm break-words">{data.bio}</p>}
      <Badges data={data} />
      <p className="text-xs text-muted">{joinedLabel(data.joinedAt)}</p>
      <CardActions data={data} onChanged={onChanged} />
      {!data.isMe && <ReportButton targetType="profile" targetId={data.id} className="w-full justify-center" />}
      <Link href={`/u/${data.username}`} className="flex min-h-11 items-center justify-center text-sm font-semibold text-muted hover:text-text hover:underline">
        Atvērt profilu
      </Link>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h3 className="mb-2 font-display text-base font-bold">{title}</h3>
      {children}
    </section>
  );
}

interface DetailBodyProps {
  data: ProfileDetailData;
  onChanged?: () => void;
  onOpenFriend?: (username: string) => void;
}

// 2. solis: vidējais logs līdz 720 px ar vāku, aprakstu, projektiem, spēlēm un draugiem.
export function ProfileDetailBody({ data, onChanged = () => {}, onOpenFriend }: DetailBodyProps) {
  return (
    <div className="space-y-5 pb-2">
      <LaptopCover items={data.cover} bg={data.coverBg} label={`${data.username} vāks ar ${data.cover.length} uzlīmēm`} />
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name={data.username} src={data.avatarUrl} userId={data.id} size={64} />
        <div className="min-w-0 flex-1">
          <p className={cx("truncate font-display text-2xl font-extrabold", data.isPlus && "text-[var(--plume-ink)]")}>{data.username}</p>
          <Status data={data} />
        </div>
      </div>
      <Chips data={data} />
      {data.bio && <p className="break-words">{data.bio}</p>}
      <div className="max-w-sm">
        <CardActions data={data} onChanged={onChanged} />
      </div>

      <Section title={`Uzlīmes (${data.stickerCount})`}>
        {data.badges.length > 0 ? <Badges data={data} /> : <p className="text-sm text-muted">Vēl nav uzlīmju.</p>}
      </Section>

      <Section title="Projekti">
        {data.ships.length === 0 ? (
          <p className="text-sm text-muted">Vēl nav apstiprinātu projektu.</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {data.ships.map((s) => (
              <li key={s.id}>
                <a
                  href={s.demo_url ?? s.repo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-11 items-center rounded-[12px] bg-raised px-3 text-sm font-semibold hover:bg-line"
                >
                  <span className="truncate">{s.title}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Spēles">
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <GameController weight="fill" size={16} aria-hidden /> Spēļu sadaļa vēl top.
        </p>
      </Section>

      <Section title={`Draugi (${data.friendCount})`}>
        {data.friends.length === 0 ? (
          <p className="text-sm text-muted">Vēl nav draugu.</p>
        ) : (
          <ul className="flex flex-wrap gap-2">
            {data.friends.map((f) => (
              <li key={f.id}>
                <button
                  onClick={() => onOpenFriend?.(f.username)}
                  disabled={!onOpenFriend}
                  className="flex min-h-11 items-center gap-2 rounded-[12px] bg-raised py-1.5 pr-3 pl-1.5 text-sm font-semibold hover:bg-line disabled:pointer-events-none"
                >
                  <Avatar name={f.username} src={f.avatar_url} userId={f.id} size={28} />
                  {f.username}
                </button>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {!data.isMe && <ReportButton targetType="profile" targetId={data.id} />}
      <ButtonLink href={`/u/${data.username}`} variant="secondary" className="w-full">
        Atvērt profilu
      </ButtonLink>
    </div>
  );
}
