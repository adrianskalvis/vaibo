import { TopStatus } from "@/components/shell/TopStatus";
import { getMe, getTodayQuest } from "@/lib/data/me";

// Servera daļa: paņem XP, sēriju un uzdevumu, nodod klienta komponentei.
export async function StatusSlot() {
  const [me, quest] = await Promise.all([getMe(), getTodayQuest()]);
  if (!me) return <TopStatus xp={0} streak={0} quest={null} guest />;
  return (
    <TopStatus
      xp={me.profile.xp}
      streak={me.profile.streak}
      quest={quest ? { id: quest.id, title: quest.title, tip: quest.tip, xp: quest.xp, done: quest.done } : null}
    />
  );
}
