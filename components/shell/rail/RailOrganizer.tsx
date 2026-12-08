"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Check, FolderMinus, FolderPlus, FolderSimple } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { ClubIcon } from "@/components/shell/ClubIcon";
import { cx } from "@/lib/cx";
import { CLUB_COLORS } from "@/lib/types";
import {
  FOLDER_NAME_MAX,
  findFolderOf,
  move,
  step,
  takeOut,
  ungroup,
  updateFolder,
  type RailFolder,
  type RailLayout,
} from "@/lib/rail/layout";
import { COLOR_NAMES, type RailClub } from "./types";

interface RailOrganizerProps {
  open: boolean;
  onClose: () => void;
  layout: RailLayout;
  byId: Map<string, RailClub>;
  onChange: (next: RailLayout) => void;
}

const iconButton =
  "grid size-11 place-items-center rounded-[12px] text-muted hover:bg-raised hover:text-text disabled:opacity-30 disabled:hover:bg-transparent";

// Tastatūras un ekrāna lasītāja ceļš grupu joslai: tas pats, ko dara vilkšana.
export function RailOrganizer({ open, onClose, layout, byId, onChange }: RailOrganizerProps) {
  const colorOf = (id: string) => byId.get(id)?.color ?? "debess";
  const folders = layout.items.filter((i): i is RailFolder => i.t === "folder");

  const clubRow = (id: string, index: number, total: number, nextId: string | null) => {
    const club = byId.get(id);
    if (!club) return null;
    const folder = findFolderOf(layout, id);
    return (
      <li key={id} className="flex min-h-12 flex-wrap items-center gap-x-2 gap-y-1">
        <span className="flex min-w-32 flex-1 items-center gap-2">
          <ClubIcon name={club.name} color={club.color} size={32} className="rounded-[12px]" />
          <span className="min-w-0 truncate font-semibold">{club.name}</span>
        </span>
        <button type="button" className={iconButton} disabled={index === 0 && !folder} onClick={() => onChange(step(layout, id, -1))} aria-label={`Pārcelt ${club.name} augšup`}>
          <ArrowUp weight="bold" size={18} aria-hidden />
        </button>
        <button type="button" className={iconButton} disabled={index === total - 1 && !folder} onClick={() => onChange(step(layout, id, 1))} aria-label={`Pārcelt ${club.name} lejup`}>
          <ArrowDown weight="bold" size={18} aria-hidden />
        </button>
        {!folder && nextId && (
          <button
            type="button"
            className={iconButton}
            onClick={() => onChange(move(layout, nextId, { type: "into", targetId: id }, { colorOf }))}
            aria-label={`Likt ${club.name} un ${byId.get(nextId)?.name ?? "nākamo grupu"} vienā mapē`}
            title="Likt vienā mapē ar nākamo grupu"
          >
            <FolderPlus weight="fill" size={20} aria-hidden />
          </button>
        )}
        {folder && (
          <button type="button" className={iconButton} onClick={() => onChange(takeOut(layout, id))} aria-label={`Izņemt ${club.name} no mapes`} title="Izņemt no mapes">
            <FolderMinus weight="fill" size={20} aria-hidden />
          </button>
        )}
        {!folder && folders.length > 0 && (
          <select
            aria-label={`Mape grupai ${club.name}`}
            value=""
            onChange={(e) => e.target.value && onChange(move(layout, id, { type: "into", targetId: e.target.value }, { colorOf }))}
            className="h-11 max-w-36 rounded-[12px] bg-raised px-2 text-sm"
          >
            <option value="">Ielikt mapē</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        )}
      </li>
    );
  };

  return (
    <Sheet open={open} onClose={onClose} title="Grupu secība joslā">
      <p className="mb-4 text-sm text-muted">
        Joslā grupas var vilkt ar peli. Uzvelc grupu uz citas, un rodas mape. Ar tastatūru izvēlies grupu joslā un spied Alt un bultiņu.
      </p>
      <ol className="space-y-2">
        {layout.items.map((item, index) => {
          const next = layout.items[index + 1];
          const nextClubId = next?.t === "club" ? next.id : null;
          if (item.t === "club") return clubRow(item.id, index, layout.items.length, nextClubId);
          return (
            <FolderRow
              key={item.id}
              folder={item}
              first={index === 0}
              last={index === layout.items.length - 1}
              layout={layout}
              onChange={onChange}
            >
              {item.clubs.map((id, i) => clubRow(id, i, item.clubs.length, null))}
            </FolderRow>
          );
        })}
      </ol>
    </Sheet>
  );
}

interface FolderRowProps {
  folder: RailFolder;
  first: boolean;
  last: boolean;
  layout: RailLayout;
  onChange: (next: RailLayout) => void;
  children: React.ReactNode;
}

function FolderRow({ folder, first, last, layout, onChange, children }: FolderRowProps) {
  const [name, setName] = useState(folder.name);
  const commitName = () => {
    if (name.trim() && name.trim() !== folder.name) onChange(updateFolder(layout, folder.id, { name }));
    else setName(folder.name);
  };

  return (
    <li data-color={folder.color} className="rounded-[20px] bg-raised p-3">
      <div className="flex flex-wrap items-center gap-2">
        <FolderSimple weight="fill" size={24} className="text-accent-ink" aria-hidden />
        <input
          value={name}
          maxLength={FOLDER_NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), commitName())}
          aria-label="Mapes nosaukums"
          className="h-11 min-w-0 flex-1 rounded-[12px] bg-bg px-3 font-semibold"
        />
        <button type="button" className={iconButton} disabled={first} onClick={() => onChange(step(layout, folder.id, -1))} aria-label={`Pārcelt mapi ${folder.name} augšup`}>
          <ArrowUp weight="bold" size={18} aria-hidden />
        </button>
        <button type="button" className={iconButton} disabled={last} onClick={() => onChange(step(layout, folder.id, 1))} aria-label={`Pārcelt mapi ${folder.name} lejup`}>
          <ArrowDown weight="bold" size={18} aria-hidden />
        </button>
      </div>
      <fieldset className="mt-3 flex flex-wrap items-center gap-2">
        <legend className="sr-only">Mapes krāsa</legend>
        {CLUB_COLORS.map((color) => (
          <label key={color} data-color={color} className="grid size-11 cursor-pointer place-items-center">
            <input
              type="radio"
              name={`color-${folder.id}`}
              value={color}
              checked={folder.color === color}
              onChange={() => onChange(updateFolder(layout, folder.id, { color }))}
              className="peer sr-only"
            />
            <span
              className={cx(
                "grid size-9 place-items-center rounded-full bg-accent text-on-color ring-offset-2 ring-offset-raised peer-focus-visible:ring-2 peer-focus-visible:ring-text",
                folder.color === color && "ring-3 ring-text",
              )}
              title={COLOR_NAMES[color]}
            >
              {folder.color === color && <Check weight="bold" size={18} aria-hidden />}
            </span>
            <span className="sr-only">{COLOR_NAMES[color]}</span>
          </label>
        ))}
        <button
          type="button"
          onClick={() => onChange(ungroup(layout, folder.id))}
          className="ml-auto min-h-11 rounded-[12px] px-3 text-sm font-semibold text-muted hover:bg-raised hover:text-text"
        >
          Izjaukt mapi
        </button>
      </fieldset>
      <ol className="mt-3 space-y-2 border-l-2 border-line pl-3">{children}</ol>
    </li>
  );
}
