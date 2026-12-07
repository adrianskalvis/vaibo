import "server-only";
import { existsSync } from "node:fs";
import path from "node:path";

const CANDIDATES = ["vaibins.svg", "vaibins.webp", "vaibins.png"];

// Vaibiņš vēl nav uzzīmēts. Kad public/vaibins/ parādās attēls, tas tiek rādīts. Līdz tam nekas.
export function MascotSlot({ size = 160, className }: { size?: number; className?: string }) {
  const file = CANDIDATES.find((name) => existsSync(path.join(process.cwd(), "public", "vaibins", name)));
  if (!file) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/vaibins/${file}`} alt="Vaibiņš" width={size} height={size} className={className} />
  );
}
