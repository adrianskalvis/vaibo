"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import type { DropTarget } from "@/lib/rail/layout";

// Pēc cik pikseļiem klikšķis kļūst par vilkšanu.
const DRAG_THRESHOLD_PX = 6;
// Elementa augšējā un apakšējā daļa nozīmē "pirms" un "pēc", vidus "iekšā".
const EDGE_ZONE = 0.28;

export interface DragState {
  id: string;
  kind: "club" | "folder";
  x: number;
  y: number;
  target: DropTarget | null;
  // Mērķa elementa vieta ekrānā, lai uzzīmētu svītru vai rāmi.
  targetRect: DOMRect | null;
}

interface Pending {
  id: string;
  kind: "club" | "folder";
  startX: number;
  startY: number;
  active: boolean;
}

// Velkamais elements ir `[data-rail-id]` ar `data-rail-kind` ("club" vai "folder").
// Mapei ir `data-rail-open`, grupai mapē `data-rail-parent`. Pele un pildspalva velk, pirksts ritina joslu.
export function useRailDrag(containerRef: RefObject<HTMLElement | null>, onDrop: (id: string, target: DropTarget) => void) {
  const [drag, setDrag] = useState<DragState | null>(null);
  const pending = useRef<Pending | null>(null);
  const targetRef = useRef<DropTarget | null>(null);
  const onDropRef = useRef(onDrop);
  useEffect(() => {
    onDropRef.current = onDrop;
  }, [onDrop]);

  const findTarget = useCallback(
    (y: number, dragged: Pending): { target: DropTarget; rect: DOMRect } | null => {
      const nodes = containerRef.current?.querySelectorAll<HTMLElement>("[data-rail-id]") ?? [];
      let best: { el: HTMLElement; rect: DOMRect; distance: number } | null = null;
      for (const el of nodes) {
        const rect = el.getBoundingClientRect();
        const distance = y < rect.top ? rect.top - y : y > rect.bottom ? y - rect.bottom : 0;
        if (!best || distance < best.distance) best = { el, rect, distance };
      }
      if (!best) return null;
      const { el, rect } = best;
      const targetId = el.dataset.railId!;
      if (targetId === dragged.id || el.dataset.railParent === dragged.id) return null;
      const ratio = (y - rect.top) / Math.max(rect.height, 1);
      const at = (type: DropTarget["type"]) => ({ target: { type, targetId }, rect });
      if (dragged.kind === "folder") return at(ratio < 0.5 ? "before" : "after");
      if (ratio < EDGE_ZONE) return at("before");
      // Atvērtas mapes galva: zem tās ir mapes grupas, tāpēc "pēc" te nav.
      if (el.dataset.railKind === "folder" && el.dataset.railOpen === "true") return at("into");
      if (ratio > 1 - EDGE_ZONE) return at("after");
      return at("into");
    },
    [containerRef],
  );

  useEffect(() => {
    const end = (commit: boolean) => {
      const current = pending.current;
      pending.current = null;
      document.body.style.removeProperty("user-select");
      if (!current?.active) return;
      setDrag(null);
      // Pēc vilkšanas pārlūks vēl izsauc klikšķi uz saites: to aptur vienu reizi.
      const swallow = (e: MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
      };
      window.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => window.removeEventListener("click", swallow, { capture: true }), 0);
      const target = targetRef.current;
      targetRef.current = null;
      if (commit && target) onDropRef.current(current.id, target);
    };
    const onMove = (e: PointerEvent) => {
      const current = pending.current;
      if (!current) return;
      if (!current.active) {
        if (Math.hypot(e.clientX - current.startX, e.clientY - current.startY) < DRAG_THRESHOLD_PX) return;
        current.active = true;
        document.body.style.setProperty("user-select", "none");
      }
      const found = findTarget(e.clientY, current);
      targetRef.current = found?.target ?? null;
      setDrag({ id: current.id, kind: current.kind, x: e.clientX, y: e.clientY, target: found?.target ?? null, targetRect: found?.rect ?? null });
    };
    const onUp = () => end(true);
    const onCancel = () => end(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") end(false);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
    };
  }, [findTarget]);

  const onPointerDown = useCallback((e: ReactPointerEvent<HTMLElement>) => {
    if (e.button !== 0 || e.pointerType === "touch") return;
    const el = (e.target as HTMLElement).closest<HTMLElement>("[data-rail-id]");
    const kind = el?.dataset.railKind;
    if (!el || (kind !== "club" && kind !== "folder")) return;
    pending.current = { id: el.dataset.railId!, kind, startX: e.clientX, startY: e.clientY, active: false };
  }, []);

  return { drag, onPointerDown };
}
