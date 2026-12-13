"use client";

import dynamic from "next/dynamic";
import { useEffect, useState, type ComponentType } from "react";
import { afterLoad } from "@/lib/after-load";
import { Sheet } from "@/components/ui/Sheet";

// Logi, kas atveras tikai pēc klikšķa (punkts 34). Čata lapā tie bija apmēram 80 KB JS pirms pirmā attēla.
// Tagad tos ielādē pirmajā atvēršanas reizē vai ar `usePreloadSheets` pēc lapas `load` notikuma.
// Pēc pirmās atvēršanas logs paliek DOM, lai aizvēršanas kustība strādā.
function onFirstOpen<P extends { open: boolean }>(Inner: ComponentType<P>): ComponentType<P> {
  function LazySheet(props: P) {
    const [seen, setSeen] = useState(props.open);
    if (props.open && !seen) setSeen(true);
    return seen ? <Inner {...props} /> : null;
  }
  return LazySheet;
}

type SheetBase = { open: boolean; onClose: () => void };

// Ja JS gabalu ielādēt neizdodas (piemēram, cilne atvērta pāri jaunai versijai un vecais fails ir 404),
// logs pasaka, ko darīt. Bez tā kļūda nonāktu līdz app/(app)/error.tsx un aizstātu visu čatu.
function LoadFailed({ open, onClose }: SheetBase) {
  return (
    <Sheet open={open} onClose={onClose} title="Neizdevās atvērt">
      <p className="text-muted">Pārlādē lapu un pamēģini vēlreiz.</p>
    </Sheet>
  );
}

function safe<P extends SheetBase>(load: () => Promise<ComponentType<P>>): () => Promise<ComponentType<P>> {
  return () => load().catch(() => LoadFailed as ComponentType<P>);
}

const loaders = [
  () => import("@/components/emoji/EmojiPicker"),
  () => import("@/components/gif/GifPicker"),
  () => import("@/components/chat/HelpSheet"),
  () => import("@/components/messages/ForwardSheet"),
  () => import("@/components/chat/PinnedSheet"),
  () => import("@/components/ReportButton"),
  () => import("@/components/files/FileViewer"),
];

export const EmojiSheet = onFirstOpen(dynamic(safe(() => import("@/components/emoji/EmojiPicker").then((m) => m.EmojiSheet)), { ssr: false }));
export const GifSheet = onFirstOpen(dynamic(safe(() => import("@/components/gif/GifPicker").then((m) => m.GifSheet)), { ssr: false }));
export const HelpSheet = onFirstOpen(dynamic(safe(() => import("@/components/chat/HelpSheet").then((m) => m.HelpSheet)), { ssr: false }));
export const ForwardSheet = onFirstOpen(dynamic(safe(() => import("@/components/messages/ForwardSheet").then((m) => m.ForwardSheet)), { ssr: false }));
export const PinnedSheet = onFirstOpen(dynamic(safe(() => import("@/components/chat/PinnedSheet").then((m) => m.PinnedSheet)), { ssr: false }));
export const ReportSheet = onFirstOpen(dynamic(safe(() => import("@/components/ReportButton").then((m) => m.ReportSheet)), { ssr: false }));
export const FileViewer = onFirstOpen(dynamic(safe(() => import("@/components/files/FileViewer").then((m) => m.FileViewer)), { ssr: false }));

// Ielādē visus logus fonā pēc lapas `load`, lai pirmā atvēršana nav jāgaida.
export function usePreloadSheets(): void {
  useEffect(() => afterLoad(preloadSheets), []);
}

function preloadSheets(): void {
  for (const load of loaders) {
    load().catch(() => {
      // Tīkla kļūda fonā nav kļūda lietotājam: logs mēģinās ielādēties vēlreiz, kad to atvērs.
    });
  }
}
