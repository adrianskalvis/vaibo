"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { motion } from "motion/react";
import { DotsThreeVertical } from "@phosphor-icons/react";
import { Sheet } from "@/components/ui/Sheet";
import { cx } from "@/lib/cx";

export interface MenuItem {
  key: string;
  label: string;
  icon: ReactNode;
  onSelect: () => void;
  danger?: boolean;
}

interface MessageMenuProps {
  items: MenuItem[];
  onOpenChange?: (open: boolean) => void;
  // Telefonā izvēlne ir logs no apakšas. Rinda tad aizver savu darbību joslu, lai tā neaizsedz vārdu.
  onSheetOpen?: () => void;
  buttonClassName?: string;
  title?: string;
}

const MENU_WIDTH = 256;
const GAP = 6;
const PHONE = "(max-width: 767px)";

// Ziņas izvēlne ar trim punktiem (punkts 26). Datorā saraksts pie pogas, telefonā logs no apakšas.
// Saraksts ir portālā ar fixed pozīciju, jo čata rinda ritinās un darbību josla pazūd, kad pele aiziet.
export function MessageMenu({ items, onOpenChange, onSheetOpen, buttonClassName, title = "Ziņas darbības" }: MessageMenuProps) {
  const [open, setOpen] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const menuId = useId();

  const change = (next: boolean) => {
    setOpen(next);
    onOpenChange?.(next);
  };

  const openMenu = () => {
    if (window.matchMedia(PHONE).matches) {
      setSheet(true);
      onSheetOpen?.();
      return;
    }
    change(true);
  };

  const close = (refocus = true) => {
    change(false);
    setSheet(false);
    if (refocus) buttonRef.current?.focus();
  };

  // Novieto zem pogas, labajā malā. Ja apakšā vietas nav, virs pogas.
  useLayoutEffect(() => {
    if (!open || !buttonRef.current || !listRef.current) return;
    const b = buttonRef.current.getBoundingClientRect();
    const h = listRef.current.offsetHeight;
    const below = b.bottom + GAP + h <= window.innerHeight;
    setPos({
      top: below ? b.bottom + GAP : Math.max(GAP, b.top - GAP - h),
      left: Math.max(GAP, Math.min(b.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - GAP)),
    });
    // Bez ritināšanas: pozīcija vēl nav uzlikta, un fokuss ritinātu čatu, kas izvēlni uzreiz aizvērtu.
    listRef.current.querySelector<HTMLButtonElement>("[role=menuitem]")?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!listRef.current?.contains(t) && !buttonRef.current?.contains(t)) close(false);
    };
    const onScroll = () => close(false);
    document.addEventListener("pointerdown", onDown);
    window.addEventListener("resize", onScroll);
    document.addEventListener("scroll", onScroll, true);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      window.removeEventListener("resize", onScroll);
      document.removeEventListener("scroll", onScroll, true);
    };
    // close tikai aizver un ziņo vecākam, tā mainās katrā renderī.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const buttons = [...(listRef.current?.querySelectorAll<HTMLButtonElement>("[role=menuitem]") ?? [])];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const step = e.key === "ArrowDown" ? 1 : -1;
      buttons[(i + step + buttons.length) % buttons.length]?.focus();
    } else if (e.key === "Home" || e.key === "End") {
      e.preventDefault();
      buttons[e.key === "Home" ? 0 : buttons.length - 1]?.focus();
    } else if (e.key === "Tab") {
      close(false);
    }
  };

  const pick = (item: MenuItem) => {
    close(false);
    item.onSelect();
  };

  const rows = (role: "menuitem" | undefined) =>
    items.map((item) => (
      <button
        key={item.key}
        type="button"
        role={role}
        onClick={() => pick(item)}
        className={cx(
          "flex min-h-11 w-full items-center gap-3 rounded-[8px] px-3 text-left text-sm font-medium md:min-h-9",
          "focus-visible:outline-none",
          // Sarkanais teksts uz bg-line ir zem 4,5:1, tāpēc bīstamām rindām fons ir bg-bg.
          item.danger ? "text-[var(--kirsis-ink)] hover:bg-bg focus-visible:bg-bg" : "text-text hover:bg-line focus-visible:bg-line",
        )}
      >
        <span className="grid size-5 shrink-0 place-items-center" aria-hidden>
          {item.icon}
        </span>
        {item.label}
      </button>
    ));

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => (open ? close() : openMenu())}
        aria-haspopup="menu"
        aria-expanded={open || sheet}
        aria-controls={open ? menuId : undefined}
        aria-label={title === "Ziņas darbības" ? "Vairāk darbību" : title}
        className={cx("grid size-11 place-items-center rounded-[8px] text-muted hover:bg-line hover:text-text md:size-9", buttonClassName)}
      >
        <DotsThreeVertical size={18} weight="bold" />
      </button>
      {open &&
        createPortal(
          <motion.div
            ref={listRef}
            id={menuId}
            role="menu"
            aria-label={title}
            onKeyDown={onKeyDown}
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.12 }}
            style={{ top: pos?.top ?? -9999, left: pos?.left ?? -9999, width: MENU_WIDTH }}
            className="fixed z-50 rounded-[12px] bg-surface p-1 shadow-[var(--shadow-float)]"
          >
            {rows("menuitem")}
          </motion.div>,
          document.body,
        )}
      <Sheet open={sheet} onClose={() => close(false)} title={title}>
        <div className="space-y-0.5 pb-2">{rows(undefined)}</div>
      </Sheet>
    </>
  );
}
