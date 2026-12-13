"use client";

import { AnimatePresence, motion, useDragControls, useReducedMotion } from "motion/react";
import { useEffect, useId, useRef, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { X } from "@phosphor-icons/react";

interface SheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  // "lg" līdz 720 px: profila vidējais logs (BACKLOG punkts 25).
  // "xl": failu skatītājs (punkts 27), platāks un augstāks.
  size?: "md" | "lg" | "xl";
}

const WIDTHS = { md: "max-w-lg", lg: "max-w-[720px]", xl: "max-w-5xl" } as const;
const BODY_HEIGHTS = { md: "max-h-[70vh]", lg: "max-h-[70vh]", xl: "max-h-[82dvh]" } as const;

const spring = { type: "spring", stiffness: 420, damping: 36 } as const;

const noopSubscribe = () => () => {};
// true tikai pārlūkā pēc hidratācijas, serverī false: portālam vajag document.body.
const useIsClient = () => useSyncExternalStore(noopSubscribe, () => true, () => false);

// Logs, kas iebrauc no apakšas ar atsperi. Velc aiz roktura vai virsraksta uz leju vai Esc, lai aizvērtu.
// Vilkšana sākas tikai galvā: saturs (emoji režģis, saraksti) telefonā ritinās ar pirkstu.
// Renderē document.body portālā: galvenē ar backdrop-filter `fixed` citādi mērās pret galveni,
// un logs atvērās virs ekrāna augšmalas (atrasts 08.12., cikls 3).
export function Sheet({ open, onClose, title, children, size = "md" }: SheetProps) {
  const titleId = useId();
  const reduce = useReducedMotion();
  const isClient = useIsClient();
  const dragControls = useDragControls();
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open, onClose]);

  // Fokuss logā: atverot pāriet uz logu (ja lauks ar autoFocus to jau nepaņēma), Tab paliek logā,
  // aizverot atgriežas uz pogu, kas logu atvēra (dizaina-qa, cikls 20).
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const frame = requestAnimationFrame(() => {
      const dialog = dialogRef.current;
      if (dialog && !dialog.contains(document.activeElement)) dialog.focus();
    });
    const onTab = (e: KeyboardEvent) => {
      const dialog = dialogRef.current;
      const dialogs = document.querySelectorAll('[role="dialog"]');
      if (e.key !== "Tab" || !dialog || dialogs[dialogs.length - 1] !== dialog) return;
      const items = dialog.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]):not([type="radio"]:not(:checked)), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = dialog.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onTab);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onTab);
      if (opener?.isConnected) opener.focus();
    };
  }, [open]);

  if (!isClient) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <motion.div
            className="absolute inset-0 bg-black/50"
            initial={{ opacity: reduce ? 1 : 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            ref={dialogRef}
            tabIndex={-1}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className={`relative w-full ${WIDTHS[size]} rounded-t-[20px] bg-surface outline-none pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-[var(--shadow-float)] sm:mb-6 sm:rounded-[20px]`}
            initial={{ y: reduce ? 0 : "100%" }}
            animate={{ y: 0 }}
            exit={{ y: reduce ? 0 : "100%" }}
            transition={spring}
            drag={reduce ? false : "y"}
            dragControls={dragControls}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 90 || info.velocity.y > 600) onClose();
            }}
          >
            <div className="touch-none" onPointerDown={(e) => dragControls.start(e)}>
              <div className="mx-auto mt-2.5 h-1.5 w-10 rounded-full bg-raised sm:hidden" aria-hidden />
              <div className="flex items-center justify-between px-5 pt-3 pb-2">
                <h2 id={titleId} className="min-w-0 truncate font-display text-lg font-bold">
                  {title}
                </h2>
                <button
                  onClick={onClose}
                  className="grid size-11 place-items-center rounded-[12px] text-muted hover:bg-raised hover:text-text"
                  aria-label="Aizvērt"
                >
                  <X size={20} weight="bold" />
                </button>
              </div>
            </div>
            <div className={`${BODY_HEIGHTS[size]} overflow-y-auto px-5 thin-scroll`}>{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
