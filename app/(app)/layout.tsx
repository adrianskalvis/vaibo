import Link from "next/link";
import { redirect } from "next/navigation";
import { ServerRail } from "@/components/shell/ServerRail";
import { MobileBar } from "@/components/shell/MobileBar";
import { ClubIcon } from "@/components/shell/ClubIcon";
import { getMyClubs } from "@/lib/data/clubs";
import { getMe } from "@/lib/data/me";

// Lietotnes rāmis kā Discord: grupu josla pa kreisi, saturs vidū.
// /ienakt lapas ir ārpus šīs grupas, tāpēc pāradresācija uz plūsmu neveido cilpu.
export default async function AppLayout({ children }: LayoutProps<"/">) {
  const [me, clubs] = await Promise.all([getMe(), getMyClubs()]);

  if (me && !me.profile.onboarded_at) redirect("/ienakt/sakums");

  const groupsPanel = (
    <ul className="space-y-1 pb-4">
      {clubs.map((club) => (
        <li key={club.id}>
          <Link href={`/g/${club.slug}/cats`} className="flex min-h-14 items-center gap-3 rounded-[12px] px-2 hover:bg-raised">
            <ClubIcon name={club.name} color={club.color} size={40} locked={club.visibility === "private"} />
            <span className="font-semibold">{club.name}</span>
          </Link>
        </li>
      ))}
      <li>
        <Link href="/atklat" className="flex min-h-14 items-center gap-3 rounded-[12px] px-2 font-semibold text-muted hover:bg-raised">
          Atrast vēl grupas
        </Link>
      </li>
      {[
        { href: "/balvas", label: "Balvas" },
        { href: "/vaibo-plus", label: "Vaibo+" },
        ...(me?.profile.is_global_admin ? [{ href: "/admin", label: "Administrēšana" }] : []),
      ].map((l) => (
        <li key={l.href}>
          <Link href={l.href} className="flex min-h-14 items-center gap-3 rounded-[12px] px-2 font-semibold text-muted hover:bg-raised">
            {l.label}
          </Link>
        </li>
      ))}
    </ul>
  );

  return (
    <div className="flex h-dvh overflow-hidden">
      <div className="hidden shrink-0 md:block">
        <ServerRail clubs={clubs} guest={!me} username={me?.profile.username} isAdmin={me?.profile.is_global_admin} />
      </div>
      <div className="flex min-w-0 flex-1 flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">{children}</div>
      <MobileBar profileHref={me ? `/u/${me.profile.username}` : "/ienakt"} groupsPanel={groupsPanel} />
    </div>
  );
}
