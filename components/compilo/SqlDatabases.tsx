"use client";

// Compilo SQL datubāzu josla (BACKLOG 32): pārslēgšana starp līdz 3 datubāzēm, "Jauna datubāze" un "Dzēst".
import { Database, Plus, Trash } from "@phosphor-icons/react";
import { cx } from "@/lib/cx";
import { nextFreeSlot, slotLabel, type SqlDbState, type SqlSlot } from "@/lib/compilo/sql-databases";

type Props = {
  state: SqlDbState;
  disabled: boolean;
  onPick: (slot: SqlSlot) => void;
  onAdd: () => void;
  onRemove: (slot: SqlSlot) => void;
};

const PILL = "flex shrink-0 whitespace-nowrap min-h-11 items-center gap-1 rounded-[12px] px-2 text-sm md:min-h-9 disabled:opacity-50";

export function SqlDatabases({ state, disabled, onPick, onAdd, onRemove }: Props) {
  const full = nextFreeSlot(state) === null;
  return (
    <div role="group" aria-label="SQL datubāzes" data-testid="sql-databases" className="flex flex-nowrap items-center gap-1 overflow-x-auto border-b border-line/50 px-3 py-1">
      <Database weight="fill" size={16} className="text-muted" aria-hidden />
      {state.slots.map((slot) => (
        <button
          key={slot}
          type="button"
          aria-pressed={slot === state.active}
          disabled={disabled}
          onClick={() => onPick(slot)}
          className={cx(PILL, slot === state.active ? "bg-raised font-semibold text-text" : "text-muted hover:bg-raised hover:text-text")}
        >
          {slotLabel(slot)}
        </button>
      ))}
      <button type="button" onClick={onAdd} disabled={disabled || full} title={full ? "Var būt līdz 3 datubāzēm." : undefined} className={cx(PILL, "text-muted hover:bg-raised hover:text-text")}>
        <Plus weight="bold" size={16} /> Jauna datubāze
      </button>
      {state.active !== "main" && (
        <button type="button" onClick={() => onRemove(state.active)} disabled={disabled} aria-label="Dzēst datubāzi" className={cx(PILL, "ml-auto text-muted hover:bg-raised hover:text-text")}>
          <Trash weight="fill" size={16} /> <span className="hidden md:inline">Dzēst datubāzi</span>
        </button>
      )}
    </div>
  );
}
