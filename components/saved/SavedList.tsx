"use client";

import { useState } from "react";
import Link from "next/link";
import { ChatCircle, ChatsCircle, Trash } from "@phosphor-icons/react";
import { toggleSaved } from "@/lib/actions/messages";
import type { SavedEntry } from "@/lib/data/saved";

const dateFmt = new Intl.DateTimeFormat("lv-LV", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const PREVIEW = 280;
// Priekšskatījumā koda bloku nerāda kā neapstrādātu tekstu ar ``` zīmēm.
const preview = (text: string) => text.replace(/```[\s\S]*?(```|$)/g, "[koda bloks]").slice(0, PREVIEW);

export function SavedList({ initial }: { initial: SavedEntry[] }) {
  const [items, setItems] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  const remove = (entry: SavedEntry) => {
    setItems((prev) => prev.filter((x) => x !== entry));
    void toggleSaved({ kind: entry.kind, id: entry.id }).then((res) => {
      if (res.ok && res.data?.saved === false) return;
      setItems(initial);
      setError(res.error ?? "Neizdevās noņemt. Pārlādē lapu.");
    });
  };

  if (items.length === 0) {
    return <p className="rounded-[20px] bg-surface p-5 text-muted">Te vēl nav nekā. Pie ziņas spied trīs punktus un &quot;Saglabāt sev&quot;.</p>;
  }

  return (
    <>
      {error && (
        <p className="mb-3 text-sm text-[var(--kirsis-ink)]" role="alert">
          {error}
        </p>
      )}
      <ul className="space-y-2" aria-label="Saglabātie ieraksti">
        {items.map((e) => (
          <li key={`${e.kind}-${e.id}`} className="flex gap-3 rounded-[20px] bg-surface p-4">
            <span className="mt-0.5 text-muted" aria-hidden>
              {e.kind === "message" ? <ChatCircle size={20} weight="fill" /> : <ChatsCircle size={20} weight="fill" />}
            </span>
            <div className="min-w-0 flex-1">
              {e.available ? (
                <>
                  <p className="flex flex-wrap items-baseline gap-x-2 text-sm text-muted">
                    <span className="font-semibold text-text">{e.author ?? "kāds"}</span>
                    {e.place}
                    {e.createdAt && <time dateTime={e.createdAt}>{dateFmt.format(new Date(e.createdAt))}</time>}
                  </p>
                  {e.title && <p className="mt-1 font-semibold">{e.kind === "comment" ? `Atbilde tēmā "${e.title}"` : e.title}</p>}
                  <p className="mt-1 line-clamp-4 break-words whitespace-pre-wrap">{preview(e.text ?? "")}</p>
                  {e.href && (
                    <Link href={e.href} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-accent-ink hover:underline md:min-h-8">
                      Atvērt
                    </Link>
                  )}
                </>
              ) : (
                <p className="text-muted italic">Šis ieraksts ir izdzēsts vai tu to vairs nevari redzēt.</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => remove(e)}
              className="grid size-11 shrink-0 place-items-center rounded-[12px] text-muted hover:bg-raised hover:text-text md:size-9"
              aria-label="Noņemt no saglabātajām"
            >
              <Trash size={18} />
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
