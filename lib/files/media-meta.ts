// Atrašanās vietas dati video un audio failos (punkts 27, drosibas-audits augsts atradums).
// Telefons MP4 failā ieraksta koordinātas atomos `©xyz` vai `loci` (moov/udta) vai Apple atslēgā
// `com.apple.quicktime.location.ISO6709` (moov/meta/keys). XMP blokā tās ir `exif:GPSLatitude`.
// Video un audio pārlūks nepārkodē, tāpēc serveris šādu failu atsaka. Bez DOM un Node API.

// Gari teksti: nejauši saspiestos datos tie neparādās, tāpēc tos meklē visā failā.
const LOCATION_TEXT = ["com.apple.quicktime.location", "GPSLatitude", "exif:GPS"].map((t) =>
  Uint8Array.from([...t].map((c) => c.charCodeAt(0))),
);
// MP4 atomi ar koordinātām. Tos pārbauda tikai kā atomu tipus, jo 4 baiti mdat datos var sakrist nejauši.
const LOCATION_ATOMS = ["©xyz", "loci"];
// Konteineri, kuros ir metadati. `meta` sākas ar 4 baitiem versijas un karogu.
// Apple `keys` sarakstu pārbauda LOCATION_TEXT meklēšana.
const CONTAINERS = ["moov", "udta", "trak", "meta", "ilst"];
const MAX_DEPTH = 6;

function indexOf(bytes: Uint8Array, pattern: Uint8Array): number {
  const first = pattern[0];
  for (let i = bytes.indexOf(first); i !== -1 && i <= bytes.length - pattern.length; i = bytes.indexOf(first, i + 1)) {
    let ok = true;
    for (let j = 1; j < pattern.length && ok; j++) ok = bytes[i + j] === pattern[j];
    if (ok) return i;
  }
  return -1;
}

const latin1 = (bytes: Uint8Array, from: number, to: number): string => String.fromCharCode(...bytes.subarray(from, to));

function readU32(bytes: Uint8Array, at: number): number {
  return ((bytes[at] << 24) >>> 0) + (bytes[at + 1] << 16) + (bytes[at + 2] << 8) + bytes[at + 3];
}

// Iet cauri MP4 atomiem no `from` līdz `to`. true, ja kāds atoms ir ar koordinātām.
function mp4HasLocationAtom(bytes: Uint8Array, from: number, to: number, depth: number): boolean {
  let i = from;
  while (i + 8 <= to) {
    let size = readU32(bytes, i);
    const type = latin1(bytes, i + 4, i + 8);
    let header = 8;
    if (size === 1 && i + 16 <= to) {
      // 64 bitu izmērs: augšējie 4 baiti 10 MB failā ir 0.
      size = readU32(bytes, i + 12);
      header = 16;
    }
    if (size === 0) size = to - i;
    if (size < header || i + size > to) return false;
    if (LOCATION_ATOMS.includes(type)) return true;
    if (depth < MAX_DEPTH && CONTAINERS.includes(type)) {
      const childStart = i + header + (type === "meta" ? 4 : 0);
      if (mp4HasLocationAtom(bytes, childStart, i + size, depth + 1)) return true;
    }
    i += size;
  }
  return false;
}

export function hasLocationData(bytes: Uint8Array, mime: string): boolean {
  if (!mime.startsWith("video/") && !mime.startsWith("audio/")) return false;
  if (LOCATION_TEXT.some((p) => indexOf(bytes, p) !== -1)) return true;
  return mime === "video/mp4" && mp4HasLocationAtom(bytes, 0, bytes.length, 0);
}
