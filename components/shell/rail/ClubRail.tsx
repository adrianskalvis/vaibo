"use client";

import { useCallback, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { ArrowsDownUp } from "@phosphor-icons/react";
import { ClubIcon } from "@/components/shell/ClubIcon";
import { RailLink } from "@/components/shell/RailLink";
import { clubOrder, findFolderOf, move, step, updateFolder, type DropTarget, type RailLayout } from "@/lib/rail/layout";
import { RailFolderItem } from "./RailFolderItem";
import { RailOrganizer } from "./RailOrganizer";
import type { RailClub } from "./types";
import { useRailDrag } from "./useRailDrag";
import { useRailLayout } from "./useRailLayout";

interface ClubRailProps {
  clubs: RailClub[];
  initial: RailLayout;
}

// Tavas grupas joslā: velc, lai pārkārtotu, uzvelc uz citas, lai izveidotu mapi (BACKLOG punkts 8).
// Secība saglabājas `rail_layouts` caur `rpc_save_rail_layout`. Tastatūrai: Alt un bultiņas vai poga "Kārtot grupas".
export function ClubRail({ clubs, initial }: ClubRailProps) {
  const { layout, persist, error } = useRailLayout(initial);
  const [announcement, setAnnouncement] = useState("");
  const [organizerOpen, setOrganizerOpen] = useState(false);
  const listRef = useRef<HTMLUListElement>(null);
  const byId = useMemo(() => new Map(clubs.map((c) => [c.id, c])), [clubs]);
  const colorOf = useCallback((id: string) => byId.get(id)?.color ?? "debess", [byId]);

  const nameOf = useCallback(
    (id: string, current: RailLayout) => {
      const folder = current.items.find((i) => i.id === id);
      return folder?.t === "folder" ? `Mape ${folder.name}` : (byId.get(id)?.name ?? "");
    },
    [byId],
  );

  const onDrop = useCallback(
    (id: string, target: DropTarget) => {
      const next = move(layout, id, target, { colorOf });
      if (next === layout) return;
      persist(next);
      const created = target.type === "into" && !findFolderOf(layout, target.targetId) && byId.has(target.targetId);
      setAnnouncement(created ? `Izveidota mape no ${byId.get(target.targetId)?.name} un ${nameOf(id, layout)}.` : `${nameOf(id, layout)} ir jaunā vietā.`);
    },
    [layout, colorOf, persist, byId, nameOf],
  );

  const { drag, onPointerDown } = useRailDrag(listRef, onDrop);

  const onKeyDown = (e: KeyboardEvent<HTMLUListElement>) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-rail-id]");
    if (!el) return;
    if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
      e.preventDefault();
      setOrganizerOpen(true);
      return;
    }
    if (!e.altKey || (e.key !== "ArrowUp" && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const id = el.dataset.railId!;
    const next = step(layout, id, e.key === "ArrowUp" ? -1 : 1);
    if (next === layout) return;
    persist(next);
    const order = next.items.map((i) => i.id);
    const host = findFolderOf(next, id);
    const position = host ? host.clubs.indexOf(id) + 1 : order.indexOf(id) + 1;
    const total = host ? host.clubs.length : order.length;
    setAnnouncement(`${nameOf(id, layout)}: ${position}. vieta no ${total}${host ? ` mapē ${host.name}` : ""}.`);
    // React pārvieto DOM mezglu, un pārlūks var pazaudēt fokusu: atliek to atpakaļ.
    requestAnimationFrame(() =>
      listRef.current?.querySelector<HTMLElement>(`[data-rail-id="${id}"] a, [data-rail-id="${id}"] button`)?.focus(),
    );
  };

  const onContextMenu = (e: MouseEvent<HTMLUListElement>) => {
    if (!(e.target as HTMLElement).closest("[data-rail-id]")) return;
    e.preventDefault();
    setOrganizerOpen(true);
  };

  const ghostClub = drag?.kind === "club" ? byId.get(drag.id) : null;
  const ghostFolder = drag?.kind === "folder" ? layout.items.find((i) => i.id === drag.id) : null;

  return (
    <>
      <ul
        ref={listRef}
        aria-label="Tavas grupas"
        data-rail-order={clubOrder(layout).join(",")}
        className="flex w-full select-none flex-col gap-2"
        onPointerDown={onPointerDown}
        onKeyDown={onKeyDown}
        onContextMenu={onContextMenu}
      >
        {layout.items.map((item) => {
          if (item.t === "folder") {
            const members = item.clubs.map((id) => byId.get(id)).filter((c): c is RailClub => Boolean(c));
            return (
              <RailFolderItem
                key={item.id}
                folder={item}
                members={members}
                draggingId={drag?.id ?? null}
                onToggle={() => persist(updateFolder(layout, item.id, { open: !item.open }))}
              />
            );
          }
          const club = byId.get(item.id);
          if (!club) return null;
          return (
            <RailLink
              key={club.id}
              href={`/g/${club.slug}/cats`}
              match={`/g/${club.slug}`}
              label={club.name}
              railId={club.id}
              className={drag?.id === club.id ? "opacity-40" : undefined}
            >
              <ClubIcon name={club.name} color={club.color} locked={club.locked} />
            </RailLink>
          );
        })}
        <li className="flex justify-center">
          <button
            type="button"
            onClick={() => setOrganizerOpen(true)}
            aria-label="Kārtot grupas"
            title="Kārtot grupas"
            className="sr-only grid place-items-center rounded-[20px] bg-surface text-muted focus-visible:not-sr-only focus-visible:size-12 focus-visible:outline-3 focus-visible:outline-text"
          >
            <ArrowsDownUp weight="bold" size={22} aria-hidden />
          </button>
        </li>
      </ul>

      {drag?.target && drag.targetRect && <DropIndicator type={drag.target.type} rect={drag.targetRect} />}
      {drag && (
        // Vilktā ikona ir pa labi zem rādītāja, lai neaizsedz svītru vai rāmi.
        <div className="pointer-events-none fixed z-50 drop-shadow-xl" style={{ left: drag.x + 12, top: drag.y + 8 }} aria-hidden>
          {ghostClub && <ClubIcon name={ghostClub.name} color={ghostClub.color} />}
          {ghostFolder?.t === "folder" && (
            <span data-color={ghostFolder.color} className="grid size-12 place-items-center rounded-[20px] bg-accent text-xs font-bold text-on-color">
              {ghostFolder.clubs.length}
            </span>
          )}
        </div>
      )}

      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {error && (
        <p role="alert" className="fixed bottom-4 left-20 z-50 max-w-64 rounded-[12px] bg-raised px-3 py-2 text-sm shadow-lg">
          {error}
        </p>
      )}

      <RailOrganizer
        open={organizerOpen}
        onClose={() => setOrganizerOpen(false)}
        layout={layout}
        byId={byId}
        onChange={(next) => {
          persist(next);
          setAnnouncement("Saglabāts.");
        }}
      />
    </>
  );
}

// Svītra virs vai zem mērķa ("pirms", "pēc") vai rāmis ap to ("iekšā", rodas mape).
function DropIndicator({ type, rect }: { type: DropTarget["type"]; rect: DOMRect }) {
  const centerX = rect.left + rect.width / 2;
  if (type === "into") {
    return (
      <span
        data-rail-drop="into"
        className="pointer-events-none fixed z-[60] size-14 rounded-[24px] ring-3 ring-text"
        style={{ left: centerX - 28, top: rect.top + rect.height / 2 - 28 }}
        aria-hidden
      />
    );
  }
  const top = type === "before" ? rect.top - 6 : rect.bottom + 2;
  return (
    <span
      data-rail-drop={type}
      className="pointer-events-none fixed z-[60] h-1 w-12 rounded-full bg-text"
      style={{ left: centerX - 24, top }}
      aria-hidden
    />
  );
}

