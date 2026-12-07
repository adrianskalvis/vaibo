import type { ReactNode } from "react";
import { StatusSlot } from "@/components/shell/StatusSlot";

// Augšējā josla lapām ārpus grupām. Pa labi vienmēr XP, sērija un uzdevums.
export function PageHeader({ title, icon, children }: { title: string; icon?: ReactNode; children?: ReactNode }) {
  return (
    <header className="sticky top-0 z-30 flex min-h-14 items-center gap-3 border-b border-line/50 bg-glass px-4 backdrop-blur-xl">
      {icon && <span className="text-muted">{icon}</span>}
      <h1 className="min-w-0 flex-1 truncate font-display text-lg font-bold">{title}</h1>
      {children}
      <StatusSlot />
    </header>
  );
}
