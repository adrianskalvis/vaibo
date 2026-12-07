import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Plus } from "@phosphor-icons/react/dist/ssr";
import { PageHeader } from "@/components/shell/PageHeader";
import { NewClubForm } from "@/components/club/NewClubForm";
import { getMe } from "@/lib/data/me";

export const metadata: Metadata = { title: "Jauna grupa" };

export default async function NewClubPage() {
  if (!(await getMe())) redirect("/ienakt");
  return (
    <>
      <PageHeader title="Jauna grupa" icon={<Plus weight="bold" size={20} />} />
      <div className="mx-auto w-full max-w-lg flex-1 overflow-y-auto px-3 py-6 md:px-6">
        <p className="mb-6 text-muted">Kurss vai komanda parasti ir privāta grupa. Pulciņš vai tēma ir publiska. Tu kļūsi par kapteini.</p>
        <NewClubForm />
      </div>
    </>
  );
}
