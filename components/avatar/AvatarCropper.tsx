"use client";

import { useRef, type KeyboardEvent, type PointerEvent, type WheelEvent } from "react";
import { MagnifyingGlassMinus, MagnifyingGlassPlus } from "@phosphor-icons/react";
import { MAX_ZOOM, baseScale, clampCrop, zoomCrop, type Crop } from "@/lib/avatar/rules";
import type { OpenedImage } from "@/lib/avatar/encode";

export const CROP_VIEW = 272;
const KEY_STEP = 8;
const ZOOM_STEP = 0.1;
const WHEEL_ZOOM = 0.0015;

interface AvatarCropperProps {
  image: OpenedImage;
  crop: Crop;
  onChange: (next: Crop) => void;
}

// Kvadrāta logs ar apļa masku. Velc ar peli vai pirkstu, tuvini ar slīdni, ritenīti vai + un -.
export function AvatarCropper({ image, crop, onChange }: AvatarCropperProps) {
  const drag = useRef<{ id: number; x: number; y: number; start: Crop } | null>(null);
  const { width: w, height: h } = image;
  const scale = baseScale(w, h, CROP_VIEW) * crop.zoom;
  const move = (dx: number, dy: number, from = crop) => onChange(clampCrop({ ...from, x: from.x + dx, y: from.y + dy }, w, h, CROP_VIEW));
  const zoomTo = (z: number) => onChange(zoomCrop(crop, z, w, h, CROP_VIEW));

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, start: crop };
  };
  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    move(e.clientX - d.x, e.clientY - d.y, d.start);
  };
  const endDrag = () => {
    drag.current = null;
  };
  const onWheel = (e: WheelEvent<HTMLDivElement>) => zoomTo(crop.zoom - e.deltaY * WHEEL_ZOOM);
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const moves: Record<string, [number, number]> = { ArrowLeft: [KEY_STEP, 0], ArrowRight: [-KEY_STEP, 0], ArrowUp: [0, KEY_STEP], ArrowDown: [0, -KEY_STEP] };
    if (moves[e.key]) move(...moves[e.key]);
    else if (e.key === "+" || e.key === "=") zoomTo(crop.zoom + ZOOM_STEP);
    else if (e.key === "-") zoomTo(crop.zoom - ZOOM_STEP);
    else return;
    e.preventDefault();
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        role="group"
        tabIndex={0}
        aria-label="Bildes izgriezums. Bultiņas pārvieto, plus tuvina, mīnus attālina."
        className="relative cursor-grab touch-none overflow-hidden rounded-[20px] bg-raised select-none focus-visible:rounded-[20px]! active:cursor-grabbing"
        style={{ width: CROP_VIEW, height: CROP_VIEW }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onWheel={onWheel}
        onKeyDown={onKeyDown}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={image.url}
          alt=""
          draggable={false}
          className="pointer-events-none absolute top-0 left-0 max-w-none"
          style={{ width: w * scale, height: h * scale, transform: `translate(${crop.x}px, ${crop.y}px)` }}
        />
        <div aria-hidden className="pointer-events-none absolute inset-0 rounded-full shadow-[0_0_0_200px_rgb(0_0_0/0.55)] ring-2 ring-white/80" />
      </div>
      <div className="flex w-full max-w-[272px] items-center gap-2">
        <button type="button" onClick={() => zoomTo(crop.zoom - ZOOM_STEP * 3)} aria-label="Attālināt" className="grid size-11 place-items-center rounded-[12px] text-muted hover:bg-raised hover:text-text focus-visible:rounded-[12px]!">
          <MagnifyingGlassMinus size={20} aria-hidden />
        </button>
        <label className="sr-only" htmlFor="avatar-zoom">
          Tuvinājums
        </label>
        <input
          id="avatar-zoom"
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={crop.zoom}
          onChange={(e) => zoomTo(Number(e.target.value))}
          className="h-11 min-w-0 flex-1 accent-[var(--accent)]"
        />
        <button type="button" onClick={() => zoomTo(crop.zoom + ZOOM_STEP * 3)} aria-label="Tuvināt" className="grid size-11 place-items-center rounded-[12px] text-muted hover:bg-raised hover:text-text focus-visible:rounded-[12px]!">
          <MagnifyingGlassPlus size={20} aria-hidden />
        </button>
      </div>
    </div>
  );
}
