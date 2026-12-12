"use client";

import { useEffect, useState, useTransition } from "react";
import { ArrowClockwise, ArrowCounterClockwise, Minus, Plus, Trash } from "@phosphor-icons/react";
import { LaptopCover, defaultPlacement, type CoverItem } from "@/components/cover/LaptopCover";
import { Button } from "@/components/ui/Button";
import { stickerSrc, type StickerArt } from "@/components/ui/Sticker";
import { saveCover } from "@/lib/actions/profile";
import type { CoverBg } from "@/lib/types";
import { cx } from "@/lib/cx";

interface OwnedSticker extends StickerArt {
  id: string;
}

interface CoverEditorProps {
  initial: CoverItem[];
  owned: OwnedSticker[];
  bg: CoverBg;
  onSaved?: () => void;
  saveLabel?: string;
  // Profila labošanas priekšskatījums redz vāku, kamēr to velk (BACKLOG punkts 25).
  onChange?: (items: CoverItem[]) => void;
}

const ROTATE_STEP = 10;
const SCALE_STEP = 0.15;

// Velc, groz, mēro, saglabā. Zem vāka: uzlīmes, kas vēl nav uzlīmētas.
export function CoverEditor({ initial, owned, bg, onSaved, onChange, saveLabel = "Saglabāt vāku" }: CoverEditorProps) {
  const [items, setItems] = useState(initial);

  useEffect(() => {
    onChange?.(items);
  }, [items, onChange]);
  const [selected, setSelected] = useState<string | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const tray = owned.filter((s) => !items.some((i) => i.sticker_id === s.id));
  const current = items.find((i) => i.sticker_id === selected);
  const topZ = items.reduce((m, i) => Math.max(m, i.z), 0);

  const update = (id: string, patch: Partial<CoverItem>) =>
    setItems((prev) => prev.map((i) => (i.sticker_id === id ? { ...i, ...patch } : i)));

  const select = (id: string | null) => {
    setSelected(id);
    if (id && items.find((i) => i.sticker_id === id)?.z !== topZ) update(id, { z: topZ + 1 });
  };

  const place = (s: OwnedSticker) => {
    const next: CoverItem = { sticker_id: s.id, ...defaultPlacement(s, items.length), z: topZ + 1 };
    setItems((prev) => [...prev, next]);
    setSelected(s.id);
    setMessage(null);
  };

  const save = () =>
    start(async () => {
      const res = await saveCover(items.map(({ art: _art, ...rest }) => (void _art, { ...rest, z: Math.min(100, rest.z) })));
      setMessage(res.ok ? { ok: true, text: "Pielīmēts. Citi to redz tavā profilā." } : { ok: false, text: res.error ?? "Neizdevās." });
      if (res.ok) onSaved?.();
    });

  const ctl = "grid size-11 place-items-center rounded-[12px] bg-raised text-text hover:bg-line disabled:opacity-40";

  return (
    <div className="space-y-4">
      <LaptopCover
        items={items}
        bg={bg}
        editable
        selected={selected}
        onSelect={select}
        onMove={(id, x, y) => update(id, { x, y })}
        label="Tavs vāks. Velc uzlīmes ar peli vai pirkstu."
      />
      <div className="flex flex-wrap items-center gap-2" aria-label="Izvēlētā uzlīme">
        <button className={ctl} disabled={!current} onClick={() => current && update(current.sticker_id, { rotation: Math.max(-180, current.rotation - ROTATE_STEP) })} aria-label="Pagriezt pa kreisi">
          <ArrowCounterClockwise size={20} weight="bold" />
        </button>
        <button className={ctl} disabled={!current} onClick={() => current && update(current.sticker_id, { rotation: Math.min(180, current.rotation + ROTATE_STEP) })} aria-label="Pagriezt pa labi">
          <ArrowClockwise size={20} weight="bold" />
        </button>
        <button className={ctl} disabled={!current || current.scale <= 0.55} onClick={() => current && update(current.sticker_id, { scale: Math.max(0.5, +(current.scale - SCALE_STEP).toFixed(2)) })} aria-label="Mazāka">
          <Minus size={20} weight="bold" />
        </button>
        <button className={ctl} disabled={!current || current.scale >= 1.95} onClick={() => current && update(current.sticker_id, { scale: Math.min(2, +(current.scale + SCALE_STEP).toFixed(2)) })} aria-label="Lielāka">
          <Plus size={20} weight="bold" />
        </button>
        <button
          className={ctl}
          disabled={!current}
          onClick={() => {
            if (!current) return;
            setItems((prev) => prev.filter((i) => i.sticker_id !== current.sticker_id));
            setSelected(null);
          }}
          aria-label="Noņemt no vāka"
        >
          <Trash size={20} weight="fill" />
        </button>
        <span className="flex-1" />
        <Button size="lg" onClick={save} disabled={pending}>
          {pending ? "Līmēju" : saveLabel}
        </Button>
      </div>
      {message && (
        <p className={cx("text-sm font-medium", message.ok ? "text-[var(--zale-ink)]" : "text-[var(--kirsis-ink)]")} role="status">
          {message.text}
        </p>
      )}
      <div>
        <p className="mb-2 text-sm font-semibold text-muted">{tray.length ? "Tavas uzlīmes. Pieskaries, lai uzliktu." : "Visas tavas uzlīmes ir uz vāka."}</p>
        {tray.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {tray.map((s) => (
              <li key={s.id}>
                <button onClick={() => place(s)} className="grid size-20 place-items-center rounded-[12px] bg-surface p-2 hover:bg-raised" aria-label={`Uzlikt: ${s.name}`}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={stickerSrc(s)} alt="" className="sticker-shadow size-full" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
