"use client";

import { PushPin } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { MessageContent, type ContentParts } from "@/components/chat/MessageContent";
import type { ChatAuthor, ChatMessage } from "@/lib/data/chat";
import { MAX_PINS } from "@/lib/messages/menu";

const dateFmt = new Intl.DateTimeFormat("lv-LV", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

interface PinnedSheetProps {
  open: boolean;
  onClose: () => void;
  pins: { message: ChatMessage; author?: ChatAuthor; content: ContentParts; inList: boolean }[];
  canUnpin: boolean;
  onJump: (id: string) => void;
  onUnpin: (id: string) => void;
}

// Kanāla piespraustās ziņas (līdz 50). Piesprauž un atsprauž grupas administrators.
export function PinnedSheet({ open, onClose, pins, canUnpin, onJump, onUnpin }: PinnedSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title={pins.length >= MAX_PINS - 5 ? `Piespraustās ziņas: ${pins.length} no ${MAX_PINS}` : `Piespraustās ziņas: ${pins.length}`}>
      {pins.length === 0 ? (
        <p className="pb-4 text-muted">Te vēl nav nevienas. Administrators var piespraust ziņu ar trim punktiem pie tās.</p>
      ) : (
        <ul className="max-h-[60vh] space-y-2 overflow-y-auto pb-2 thin-scroll">
          {pins.map(({ message: m, author, content, inList }) => (
            <li key={m.id} className="rounded-[12px] bg-bg p-3">
              <p className="flex items-baseline gap-2 text-sm">
                <span className="font-semibold">{author?.username ?? "kāds"}</span>
                <time className="text-xs text-muted" dateTime={m.created_at}>
                  {dateFmt.format(new Date(m.created_at))}
                </time>
              </p>
              {m.forwarded_from ? <p className="text-sm text-muted">Pārsūtīta ziņa</p> : <MessageContent parts={content} body={m.body} edited={false} />}
              <div className="mt-1 flex gap-4 text-sm font-semibold">
                {inList && (
                  <button type="button" onClick={() => onJump(m.id)} className="inline-flex min-h-11 items-center text-accent-ink hover:underline md:min-h-8">
                    Rādīt čatā
                  </button>
                )}
                {canUnpin && (
                  <button type="button" onClick={() => onUnpin(m.id)} className="inline-flex min-h-11 items-center gap-1 text-muted hover:text-text hover:underline md:min-h-8">
                    <PushPin size={14} aria-hidden />
                    Atspraust
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}
