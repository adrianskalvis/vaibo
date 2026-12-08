import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fire, Lightning, Sparkle, UserCircle } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { LaptopCover } from "@/components/cover/LaptopCover";
import { ProfileEdit } from "@/components/cover/ProfileEdit";
import { ShipCard } from "@/components/ships/ShipCard";
import { ReportButton } from "@/components/ReportButton";
import { ThemeToggle } from "@/components/ThemeToggle";
import { Avatar } from "@/components/ui/Avatar";
import { AvatarEditor } from "@/components/avatar/AvatarEditor";
import { ButtonLink } from "@/components/ui/Button";
import { stickerSrc } from "@/lib/stickers";
import { getMe } from "@/lib/data/me";
import { getCover, getLevel, getOwnedStickers, getProfileByUsername } from "@/lib/data/profile";
import { getShips } from "@/lib/data/ships";
import { getFriendsOf, getRelation } from "@/lib/data/friends";
import { FriendControls } from "@/components/friends/FriendControls";
import { signOut } from "@/lib/actions/auth";

export async function generateMetadata({ params }: PageProps<"/u/[username]">): Promise<Metadata> {
  const { username } = await params;
  return { title: decodeURIComponent(username) };
}

// Kā uzlīme iegūta (user_stickers.source no datubāzes trigeriem).
const SOURCE_LABELS: Record<string, string> = {
  onboarding: "pirmā ienākšana",
  projekts: "pirmais projekts",
  serija: "dienu sērija",
  pasakums: "pasākums",
  forums: "pirmā tēma",
  komentars: "pirmā atbilde",
  admin: "dāvana",
};

// Profils ir klēpjdatora vāks. Citi to redz, īpašnieks var rediģēt.
export default async function ProfilePage({ params }: PageProps<"/u/[username]">) {
  const { username } = await params;
  const [profile, me] = await Promise.all([getProfileByUsername(decodeURIComponent(username)), getMe()]);
  if (!me) {
    return (
      <>
        <PageHeader title="Profils" icon={<UserCircle weight="fill" size={22} />} />
        <div className="p-6">
          <p className="mb-4 text-muted">Profilus redz ienākuši lietotāji.</p>
          <ButtonLink href="/ienakt">Ienākt</ButtonLink>
        </div>
      </>
    );
  }
  if (!profile) notFound();
  const isMe = me.id === profile.id;
  const [cover, owned, level, ships, friends, relation] = await Promise.all([
    getCover(profile.id),
    getOwnedStickers(profile.id),
    getLevel(profile.id),
    getShips({ limit: 60 }),
    getFriendsOf(profile.id),
    getRelation(profile.id),
  ]);
  const isPlus = Boolean(profile.plus_until && new Date(profile.plus_until) > new Date());
  const theirShips = ships.filter((s) => s.author === profile.username);

  return (
    <>
      <PageHeader title={profile.username} icon={<UserCircle weight="fill" size={22} />} />
      <div className="mx-auto w-full max-w-4xl flex-1 overflow-y-auto px-3 py-5 md:px-6">
        <section className="flex flex-wrap items-center gap-4">
          {isMe ? (
            <AvatarEditor
              userId={profile.id}
              name={profile.username}
              src={profile.avatar_url}
              stickers={owned.map((s) => ({ id: s.id, slug: s.slug, name: s.name, rarity: s.rarity, image_path: s.image_path }))}
            />
          ) : (
            <Avatar name={profile.username} src={profile.avatar_url} userId={profile.id} size={64} />
          )}
          <div className="min-w-0 flex-1">
            <h2 className="flex flex-wrap items-center gap-2 font-display text-3xl font-extrabold">
              <span className={isPlus ? "text-[var(--plume-ink)]" : ""}>{profile.username}</span>
              {isPlus && (
                <span className="inline-flex items-center gap-1 rounded-[8px] bg-plume px-2 py-0.5 font-sans text-xs font-bold text-on-color">
                  <Sparkle weight="fill" size={12} aria-hidden /> Vaibo+
                </span>
              )}
            </h2>
            {profile.bio && <p className="mt-1 text-muted">{profile.bio}</p>}
          </div>
          {!isMe && <ReportButton targetType="profile" targetId={profile.id} />}
          {!isMe && (
            <div className="w-full">
              <FriendControls userId={profile.id} username={profile.username} relation={relation} />
            </div>
          )}
        </section>

        <dl className="mt-5 grid grid-cols-3 gap-2">
          <div className="rounded-[20px] bg-surface p-4">
            <dt className="text-xs font-semibold text-muted">Līmenis</dt>
            <dd className="mt-1 font-display text-3xl font-extrabold">{level.level}</dd>
            <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-raised" aria-hidden>
              <div className="h-full rounded-full bg-saule" style={{ width: `${Math.round(level.progress * 100)}%` }} />
            </div>
            <p className="mt-1 text-xs text-muted">vēl {level.toNext} XP</p>
          </div>
          <div className="rounded-[20px] bg-surface p-4">
            <dt className="flex items-center gap-1 text-xs font-semibold text-muted">
              <Fire weight="fill" size={12} aria-hidden /> Sērija
            </dt>
            <dd className="mt-1 font-display text-3xl font-extrabold">{profile.streak}</dd>
            <p className="mt-1 text-xs text-muted">dienas pēc kārtas</p>
          </div>
          <div className="rounded-[20px] bg-surface p-4">
            <dt className="flex items-center gap-1 text-xs font-semibold text-muted">
              <Lightning weight="fill" size={12} aria-hidden /> XP
            </dt>
            <dd className="mt-1 font-display text-3xl font-extrabold">{profile.xp}</dd>
            <p className="mt-1 text-xs text-muted">tērējams balvām</p>
          </div>
        </dl>

        <section className="mt-6">
          {isMe ? (
            <ProfileEdit
              cover={cover}
              owned={owned.map((s) => ({ id: s.id, slug: s.slug, name: s.name, rarity: s.rarity, image_path: s.image_path }))}
              bg={profile.cover_bg}
              bio={profile.bio ?? ""}
              isPlus={me.isPlus}
            />
          ) : (
            <LaptopCover items={cover} bg={profile.cover_bg} label={`${profile.username} vāks ar ${cover.length} uzlīmēm`} />
          )}
        </section>

        <section className="mt-8">
          <h2 className="mb-3 font-display text-xl font-bold">Uzlīmes ({owned.length})</h2>
          {owned.length === 0 ? (
            <p className="text-muted">Vēl nav uzlīmju. Izpildi šodienas uzdevumu.</p>
          ) : (
            <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6">
              {owned.map((s) => (
                <li key={s.id} className="flex flex-col items-center gap-1 rounded-[12px] bg-surface p-3 text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={stickerSrc(s)} alt="" width={64} height={64} className="sticker-shadow size-16" />
                  <span className="text-xs font-semibold">{s.name}</span>
                  <span className="text-[11px] text-muted">{s.rarity === "parasta" ? (SOURCE_LABELS[s.source] ?? s.source) : s.rarity}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {theirShips.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 font-display text-xl font-bold">Projekti</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {theirShips.map((s) => (
                <li key={s.id} className="flex">
                  <ShipCard ship={s} className="w-full" />
                </li>
              ))}
            </ul>
          </section>
        )}

        {friends.length > 0 && (
          <section className="mt-8">
            <h2 className="mb-3 font-display text-xl font-bold">Draugi ({friends.length})</h2>
            <ul className="flex flex-wrap gap-2">
              {friends.map((f) => (
                <li key={f.id}>
                  <Link href={`/u/${f.username}`} className="flex min-h-11 items-center gap-2 rounded-[12px] bg-surface py-1.5 pr-3 pl-1.5 text-sm font-semibold hover:bg-raised">
                    <Avatar name={f.username} src={f.avatar_url} userId={f.id} size={28} />
                    {f.username}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {isMe && (
          <section className="mt-10 flex flex-wrap items-center gap-2 border-t border-line/50 pt-6">
            <ThemeToggle current={me.profile.theme} />
            <ButtonLink href="/mani-pasakumi" variant="secondary">
              Mani pasākumi
            </ButtonLink>
            <form action={signOut}>
              <button className="min-h-11 rounded-[12px] px-4 text-sm font-semibold text-muted hover:bg-raised hover:text-text">Iziet</button>
            </form>
          </section>
        )}
      </div>
    </>
  );
}
