"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { afterLoad } from "@/lib/after-load";

// Pilna lapas iepriekšielāde (forums atveras bez ielādes skata, punkts 29), bet tikai pēc lapas `load`.
// `<Link prefetch>` to sāka uzreiz pēc hidratācijas, un telefonā 61 KB foruma dati dalīja tīklu
// ar čata pirmo attēlu (punkts 34). Saitei pašai tad dod `prefetch={false}`.
export function usePrefetchAfterLoad(href: string | null | undefined): void {
  const router = useRouter();
  useEffect(() => {
    if (!href) return;
    return afterLoad(() => router.prefetch(href, { kind: "full" }));
  }, [href, router]);
}
