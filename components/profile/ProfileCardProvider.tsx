"use client";

import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Sheet } from "@/components/ui/Sheet";
import { MascotSlot } from "@/components/ui/MascotSlot";
import { ButtonLink } from "@/components/ui/Button";
import dynamic from "next/dynamic";
import { afterLoad } from "@/lib/after-load";
import { CARD_WIDTH, placeCard, type ProfileCardData, type ProfileDetailData, type Rect } from "@/lib/profile-card/types";

// Kartītes saturs (ar "Ziņot" un draugu pogām) ielādējas pēc lapas `load` vai pirmajā klikšķī (punkts 34).
const loadViews = () => import("@/components/profile/ProfileViews");
// Neizdevusies ielāde rāda teikumu kartītē, nevis kļūdas ekrānu visai lapai.
function ViewsFailed() {
  return <p className="p-4 text-sm text-muted">Profilu neizdevās atvērt. Pārlādē lapu.</p>;
}
const ProfileCardBody = dynamic(() => loadViews().then((m) => m.ProfileCardBody).catch(() => ViewsFailed), { ssr: false });
const ProfileDetailBody = dynamic(() => loadViews().then((m) => m.ProfileDetailBody).catch(() => ViewsFailed), { ssr: false });

type Step = "card" | "detail";
type Loaded<T> = { state: "loading" } | { state: "error"; message: string; guest: boolean } | { state: "ok"; data: T };

interface OpenState {
  username: string;
  clubId: string | null;
  anchor: Rect | null;
  // Lapa, kurā kartīte atvērta. Citā lapā (piemēram pēc "Atvērt profilu") tā vairs netiek rādīta.
  path: string;
  step: Step;
}

interface ProfileCardApi {
  open: (username: string, anchor: Element | null, clubId?: string | null) => void;
}

const ProfileCardContext = createContext<ProfileCardApi | null>(null);
const ClubScopeContext = createContext<string | null>(null);

const PHONE_QUERY = "(max-width: 639px)";
const subscribePhone = (cb: () => void) => {
  const mq = window.matchMedia(PHONE_QUERY);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
};
const useIsPhone = () =>
  useSyncExternalStore(
    subscribePhone,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  );
const useIsClient = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

async function fetchProfile<T>(username: string, clubId: string | null, step: Step): Promise<Loaded<T>> {
  const qs = new URLSearchParams({
    u: username,
    skats: step === "detail" ? "logs" : "karte",
  });
  if (clubId) qs.set("klubs", clubId);
  try {
    const res = await fetch(`/api/profils?${qs}`, { cache: "no-store" });
    const body = (await res.json()) as {
      ok: boolean;
      data?: T;
      error?: string;
    };
    if (!res.ok || !body.ok || !body.data)
      return {
        state: "error",
        message: body.error ?? "Profils neielādējās. Pamēģini vēlreiz.",
        guest: res.status === 401,
      };
    return { state: "ok", data: body.data };
  } catch {
    return {
      state: "error",
      message: "Nav savienojuma. Pamēģini vēlreiz.",
      guest: false,
    };
  }
}

function Status({ loaded, username }: { loaded: Loaded<unknown>; username: string }) {
  if (loaded.state === "loading") {
    return (
      <p role="status" className="py-6 text-center text-sm text-muted">
        Ielādē {username} profilu
      </p>
    );
  }
  if (loaded.state === "error") {
    return (
      <div className="space-y-3 py-4 text-center">
        <MascotSlot mood="ups" size={96} className="mx-auto" />
        <p role="alert" className="text-sm">
          {loaded.message}
        </p>
        {loaded.guest && <ButtonLink href="/ienakt">Ienākt</ButtonLink>}
      </div>
    );
  }
  return null;
}

// 1. solis datorā: kartīte pie klikšķa vietas. Esc un klikšķis ārpusē aizver.
function CardPopover({ anchor, label, onClose, children }: { anchor: Rect; label: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setPos(placeCard(anchor, { width: window.innerWidth, height: window.innerHeight }, el.offsetHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [anchor]);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown, true);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown, true);
      if (opener?.isConnected) opener.focus();
    };
  }, [onClose]);

  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-label={label}
      tabIndex={-1}
      initial={{ opacity: 0, scale: 0.96, y: 6 }}
      animate={{ opacity: 1, scale: 1, y: 0 }}
      transition={{ type: "spring", stiffness: 520, damping: 34 }}
      className="fixed z-50 rounded-[20px] bg-surface p-4 shadow-[var(--shadow-float)] outline-none"
      style={{
        width: CARD_WIDTH,
        top: pos?.top ?? -9999,
        left: pos?.left ?? -9999,
      }}
    >
      {children}
    </motion.div>
  );
}

// Profila kartīte trīs soļos (BACKLOG punkts 25): mazā kartīte, vidējais logs, pilnā lapa /u/[segvārds].
export function ProfileCardProvider({ children }: { children: ReactNode }) {
  const [opened, setOpen] = useState<OpenState | null>(null);
  useEffect(
    () =>
      afterLoad(() => {
        loadViews().catch(() => {
          // Fona ielāde neizdevās: kartīte mēģinās vēlreiz, kad to atvērs.
        });
      }),
    [],
  );
  const [card, setCard] = useState<Loaded<ProfileCardData>>({
    state: "loading",
  });
  const [detail, setDetail] = useState<Loaded<ProfileDetailData>>({
    state: "loading",
  });
  const isPhone = useIsPhone();
  const isClient = useIsClient();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const request = useRef(0);
  const open = opened && opened.path === pathname ? opened : null;

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  const load = useCallback(async (s: OpenState) => {
    const id = ++request.current;
    if (s.step === "card") {
      setCard({ state: "loading" });
      const res = await fetchProfile<ProfileCardData>(s.username, s.clubId, "card");
      if (id === request.current) setCard(res);
    } else {
      setDetail({ state: "loading" });
      const res = await fetchProfile<ProfileDetailData>(s.username, s.clubId, "detail");
      if (id === request.current) setDetail(res);
    }
  }, []);

  const show = useCallback(
    (s: OpenState) => {
      setOpen(s);
      void load(s);
    },
    [load],
  );

  const api = useMemo<ProfileCardApi>(
    () => ({
      open: (username, anchor, clubId = null) => {
        const r = anchor?.getBoundingClientRect();
        show({
          username,
          clubId,
          anchor: r ? { top: r.top, left: r.left, right: r.right, bottom: r.bottom } : null,
          step: "card",
          path: pathRef.current,
        });
      },
    }),
    [show],
  );

  const close = useCallback(() => {
    request.current++;
    setOpen(null);
  }, []);

  const reload = useCallback(() => open && void load(open), [open, load]);
  const openDetail = useCallback(() => open && show({ ...open, step: "detail" }), [open, show]);
  const openFriend = useCallback((username: string) => open && show({ ...open, username, step: "detail" }), [open, show]);

  const cardContent =
    card.state === "ok" ? (
      <ProfileCardBody data={card.data} onOpenDetail={openDetail} onChanged={reload} />
    ) : (
      <Status loaded={card} username={open?.username ?? ""} />
    );

  return (
    <ProfileCardContext.Provider value={api}>
      {children}
      {open?.step === "card" &&
        (isPhone || !open.anchor ? (
          <Sheet open onClose={close} title={open.username}>
            <div className="pb-2">{cardContent}</div>
          </Sheet>
        ) : (
          isClient &&
          createPortal(
            <CardPopover anchor={open.anchor} label={`${open.username} profila kartīte`} onClose={close}>
              {cardContent}
            </CardPopover>,
            document.body,
          )
        ))}
      <Sheet open={open?.step === "detail"} onClose={close} title={open?.username ?? ""} size="lg">
        {detail.state === "ok" ? (
          <ProfileDetailBody data={detail.data} onChanged={reload} onOpenFriend={openFriend} />
        ) : (
          <Status loaded={detail} username={open?.username ?? ""} />
        )}
      </Sheet>
    </ProfileCardContext.Provider>
  );
}

export function useProfileCard(): ProfileCardApi | null {
  return useContext(ProfileCardContext);
}

// Grupas lapās kartīte rāda lomu tieši šajā grupā.
export function ProfileClubScope({ clubId, children }: { clubId: string; children: ReactNode }) {
  return <ClubScopeContext.Provider value={clubId}>{children}</ClubScopeContext.Provider>;
}

export function useProfileClub(): string | null {
  return useContext(ClubScopeContext);
}
