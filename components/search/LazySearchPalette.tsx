"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { afterLoad } from "@/lib/after-load";
import { OPEN_SEARCH_EVENT, isSearchShortcut } from "@/lib/search-event";

const loadPalette = () => import("@/components/search/SearchPalette");
// Neizdevusies ielāde nedrīkst aizstāt lapu ar kļūdas ekrānu: tad meklēšana vienkārši neatveras.
const SearchPalette = dynamic(
  () => loadPalette().then((m) => m.SearchPalette).catch(() => () => null),
  { ssr: false },
);

// Meklēšanas logs ielādējas pirmajā Cmd+K vai pogas "Meklēt" reizē (punkts 34).
// Līdz tam lapā ir tikai šis klausītājs. Pats logs ielādējas fonā pēc lapas `load`, lai pirmā atvēršana ir tūlītēja.
export function LazySearchPalette() {
  const [wanted, setWanted] = useState(false);
  useEffect(
    () =>
      afterLoad(() => {
        loadPalette().catch(() => {
          // Fona ielāde neizdevās: logs mēģinās vēlreiz, kad lietotājs to atvērs.
        });
      }),
    [],
  );
  useEffect(() => {
    if (wanted) return;
    const onKey = (e: KeyboardEvent) => {
      if (!isSearchShortcut(e)) return;
      e.preventDefault();
      setWanted(true);
    };
    const onOpen = () => setWanted(true);
    window.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_SEARCH_EVENT, onOpen);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_SEARCH_EVENT, onOpen);
    };
  }, [wanted]);
  return wanted ? <SearchPalette initialOpen /> : null;
}
