import "server-only";
import { ClassroomControls } from "@/components/assignments/ClassroomControls";
import { getClassroomLink } from "@/lib/data/assignments";
import { getSession } from "@/lib/data/me";
import { getProviderStatus } from "@/lib/auth/providers";
import { getAccessToken } from "@/lib/classroom/tokens";
import { isClassroomMock } from "@/lib/classroom/fixtures";

// Skolotāja josla virs uzdevumiem: Google Classroom piesaiste, kursa izvēle, sinhronizācija.
// Poga strādā tikai tad, ja Supabase ir ieslēgts Google (external.google), citādi rāda "drīz".
export async function ClassroomPanel({ clubId, slug, failed = false }: { clubId: string; slug: string; failed?: boolean }) {
  const { user } = await getSession();
  if (!user) return null;
  const [providers, link, token] = await Promise.all([getProviderStatus(), getClassroomLink(clubId), getAccessToken(user.id)]);
  const enabled = isClassroomMock() || providers.enabled.has("google");
  const hasGoogleIdentity = (user.identities ?? []).some((i) => i.provider === "google");
  return (
    <ClassroomControls
      clubId={clubId}
      slug={slug}
      enabled={enabled}
      connected={Boolean(token)}
      hasGoogleIdentity={hasGoogleIdentity}
      link={link}
      failed={failed}
    />
  );
}
