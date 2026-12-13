import type { Metadata } from "next";
import { ChatChannel } from "@/components/club/views/ChatChannel";
import { channelMetadata, loadChannel } from "@/components/club/channel-page";

// Čats ir atsevišķa lapa (punkts 34): tās JS ir tikai čata kods, bez pārējo kanālu skatiem.
// Čats ir pirmajā HTML daļā bez Suspense: pirmais ziņas attēls ir lielākais elements (LCP), un pārlūks
// to sāk lādēt pirms JS. Aiz Suspense tas atnāca straumes beigās, un telefonā LCP bija 5,2 s.
export async function generateMetadata({ params }: PageProps<"/g/[slug]/cats">): Promise<Metadata> {
  return channelMetadata((await params).slug, "cats");
}

export default async function ChatPage({ params }: PageProps<"/g/[slug]/cats">) {
  const { club, channels, me, header, locked } = await loadChannel((await params).slug, "cats");
  if (locked) return locked;
  return (
    <>
      {header}
      <ChatChannel club={club} channels={channels} me={me} />
    </>
  );
}
