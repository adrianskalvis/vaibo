import type { Metadata } from "next";
import { BookmarkSimple } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { ButtonLink } from "@/components/ui/Button";
import { SavedList } from "@/components/saved/SavedList";
import { getMe } from "@/lib/data/me";
import { getSavedItems } from "@/lib/data/saved";

export const metadata: Metadata = { title: "Saglabātās" };

// Personīgs saglabāto ziņu, tēmu un atbilžu saraksts (punkts 26). Redz tikai pats.
export default async function SavedPage() {
  const me = await getMe();
  const header = <PageHeader title="Saglabātās" icon={<BookmarkSimple weight="fill" size={22} />} />;
  if (!me) {
    return (
      <>
        {header}
        <div className="p-6">
          <p className="mb-4 text-muted">Ienāc, lai saglabātu ziņas sev.</p>
          <ButtonLink href="/ienakt">Ienākt</ButtonLink>
        </div>
      </>
    );
  }
  const items = await getSavedItems();
  return (
    <>
      {header}
      <div className="mx-auto w-full max-w-2xl flex-1 overflow-y-auto px-3 py-5 md:px-6">
        <p className="mb-4 text-sm text-muted">Šo sarakstu redzi tikai tu. Saglabāt var līdz 500 ierakstiem.</p>
        <SavedList initial={items} />
      </div>
    </>
  );
}
