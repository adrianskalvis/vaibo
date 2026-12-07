"use client";

import { useEffect } from "react";

// Logi (Sheet) renderējas document.body portālā ārpus grupas [data-color], tāpēc tiem bija noklusējuma dzeltenā krāsa.
// Grupas lapā body saņem grupas krāsu, izejot no grupas tā tiek noņemta.
export function BodyAccent({ color }: { color: string }) {
  useEffect(() => {
    document.body.dataset.color = color;
    return () => {
      delete document.body.dataset.color;
    };
  }, [color]);
  return null;
}
