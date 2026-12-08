import { mascotSize, MASCOT_FILES, type MascotMood } from "@/lib/mascot";

type MascotSlotProps = {
  mood?: MascotMood;
  size?: number;
  // Viegla šūpošanās ielādes stāvokļos. Ar prefers-reduced-motion stāv uz vietas (globals.css).
  sway?: boolean;
  className?: string;
};

// Vaibiņš: 6 apstiprinātās noskaņas no public/vaibins/ (BACKLOG punkts 33). Failus nemaina.
// Attēls ir dekoratīvs (tukšs alt), jo blakus vienmēr stāv teksts, kas pasaka to pašu.
export function MascotSlot({ mood = "pamats", size = 160, sway = false, className }: MascotSlotProps) {
  const px = mascotSize(size);
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/vaibins/${MASCOT_FILES[mood]}`}
      alt=""
      aria-hidden
      data-mascot={mood}
      width={px}
      height={px}
      draggable={false}
      className={`pointer-events-none shrink-0 select-none ${sway ? "mascot-sway" : ""} ${className ?? ""}`}
    />
  );
}
