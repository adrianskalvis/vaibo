// Demo attēli failiem: 320x200 PNG no plakaniem krāsu blokiem, bez tEXt/eXIf bloķiem. Tikai zlib no Node.
import { deflateSync } from "node:zlib";

export const IMAGE_WIDTH = 320;
export const IMAGE_HEIGHT = 200;

const BG = "#15172B";
const GREEN = "#3FBF7F";
const PINK = "#FF5A7A";
const YELLOW = "#FFCB3D";
const BLUE = "#4D8DF7";
const VIOLET = "#7B5CFA";

type Rgb = readonly [number, number, number];
type Rect = (x: number, y: number, w: number, h: number, color: string) => void;

const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes: Buffer): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const head = Buffer.alloc(4);
  head.writeUInt32BE(data.length);
  const tail = Buffer.alloc(4);
  tail.writeUInt32BE(crc32(body));
  return Buffer.concat([head, body, tail]);
}

// Zīmē uz pikseļu masīva un pēc tam sakodē PNG (RGB, 8 biti, filtrs 0 katrai rindai).
function paint(draw: (rect: Rect) => void): Buffer {
  const pixels = Buffer.alloc(IMAGE_WIDTH * IMAGE_HEIGHT * 3);
  const rect: Rect = (x, y, w, h, color) => {
    const [r, g, b] = rgb(color);
    for (let py = Math.max(0, y); py < Math.min(IMAGE_HEIGHT, y + h); py += 1) {
      for (let px = Math.max(0, x); px < Math.min(IMAGE_WIDTH, x + w); px += 1) {
        pixels.set([r, g, b], (py * IMAGE_WIDTH + px) * 3);
      }
    }
  };
  rect(0, 0, IMAGE_WIDTH, IMAGE_HEIGHT, BG);
  draw(rect);

  const stride = IMAGE_WIDTH * 3;
  const raw = Buffer.alloc((stride + 1) * IMAGE_HEIGHT);
  for (let y = 0; y < IMAGE_HEIGHT; y += 1) {
    raw[y * (stride + 1)] = 0;
    pixels.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(IMAGE_WIDTH, 0);
  ihdr.writeUInt32BE(IMAGE_HEIGHT, 4);
  ihdr[8] = 8; // bitu dziļums
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

// Mazs spēles līmenis: zeme, platformas, monētas, spēlētājs un pretinieks.
function level(r: Rect): void {
  r(0, 160, 320, 40, GREEN);
  for (let x = 0; x < 320; x += 20) r(x, 160, 2, 40, BG);
  r(40, 120, 60, 10, VIOLET);
  r(130, 90, 70, 10, VIOLET);
  r(230, 120, 60, 10, VIOLET);
  for (const [x, y] of [[55, 100], [75, 100], [150, 70], [170, 70], [250, 100]]) r(x, y, 10, 10, YELLOW);
  r(20, 130, 20, 30, BLUE);
  r(25, 137, 4, 4, BG);
  r(33, 137, 4, 4, BG);
  r(200, 140, 20, 20, PINK);
  r(205, 146, 4, 4, BG);
  r(212, 146, 4, 4, BG);
}

// Pārlūka logs ar navigāciju, virsrakstu un trim kartītēm.
function browser(r: Rect): void {
  r(20, 15, 280, 170, "#232647");
  r(20, 15, 280, 20, BLUE);
  r(28, 21, 8, 8, PINK);
  r(40, 21, 8, 8, YELLOW);
  r(52, 21, 8, 8, GREEN);
  r(70, 43, 80, 8, VIOLET);
  r(160, 43, 40, 8, "#3A3F6E");
  r(210, 43, 40, 8, "#3A3F6E");
  r(40, 70, 150, 14, YELLOW);
  r(40, 92, 220, 6, "#3A3F6E");
  r(40, 104, 180, 6, "#3A3F6E");
  for (const [i, color] of [GREEN, PINK, BLUE].entries()) {
    r(40 + i * 82, 128, 72, 45, color);
    r(46 + i * 82, 134, 40, 5, BG);
  }
}

// Stabiņu diagramma bez cipariem un parakstiem: tikai forma.
function bars(r: Rect): void {
  r(40, 20, 3, 150, "#3A3F6E");
  r(40, 167, 250, 3, "#3A3F6E");
  const colors = [GREEN, PINK, YELLOW, BLUE, VIOLET];
  const heights = [60, 100, 40, 120, 80];
  for (const [i, h] of heights.entries()) r(60 + i * 46, 167 - h, 32, h, colors[i]);
}

// Termināla logs ar komandrindām.
function terminal(r: Rect): void {
  r(15, 15, 290, 170, "#0C0D1A");
  r(15, 15, 290, 16, "#3A3F6E");
  r(23, 19, 8, 8, PINK);
  r(35, 19, 8, 8, YELLOW);
  r(47, 19, 8, 8, GREEN);
  const lines: ReadonlyArray<readonly [number, number, string, string]> = [
    [10, 90, GREEN, BLUE],
    [10, 60, GREEN, "#3A3F6E"],
    [10, 140, GREEN, "#3A3F6E"],
    [10, 100, GREEN, YELLOW],
    [10, 70, GREEN, "#3A3F6E"],
    [10, 120, GREEN, PINK],
    [10, 50, GREEN, "#3A3F6E"],
  ];
  for (const [i, [x, w, prompt, text]] of lines.entries()) {
    r(25 + x - 10, 42 + i * 18, 8, 8, prompt);
    r(40, 42 + i * 18, w, 8, text);
  }
  r(40, 42 + lines.length * 18, 8, 10, GREEN);
}

// Robots: antena, galva ar acīm, ķermenis un rokas.
function robot(r: Rect): void {
  r(155, 15, 10, 25, PINK);
  r(150, 10, 20, 12, PINK);
  r(100, 40, 120, 70, BLUE);
  r(125, 60, 20, 20, YELLOW);
  r(175, 60, 20, 20, YELLOW);
  r(135, 92, 50, 6, BG);
  r(110, 118, 100, 65, VIOLET);
  r(70, 122, 32, 14, GREEN);
  r(218, 122, 32, 14, GREEN);
  r(130, 135, 60, 8, YELLOW);
  r(130, 152, 60, 8, PINK);
}

// Čata burbuļi: kreisie un labie.
function chat(r: Rect): void {
  const rows: ReadonlyArray<readonly [boolean, number, string]> = [
    [true, 150, BLUE],
    [false, 110, GREEN],
    [true, 190, VIOLET],
    [false, 150, GREEN],
    [true, 90, BLUE],
  ];
  for (const [i, [left, w, color]] of rows.entries()) {
    const y = 18 + i * 34;
    r(left ? 20 : 300 - w, y, w, 26, color);
    r(left ? 28 : 308 - w, y + 9, w - 24, 8, BG);
  }
}

// Kanban dēlis: trīs kolonnas ar kartītēm.
function kanban(r: Rect): void {
  const columns: ReadonlyArray<readonly [string, number]> = [[PINK, 2], [YELLOW, 3], [GREEN, 4]];
  for (const [i, [color, cards]] of columns.entries()) {
    const x = 15 + i * 100;
    r(x, 15, 90, 170, "#232647");
    r(x, 15, 90, 12, color);
    for (let c = 0; c < cards; c += 1) {
      r(x + 8, 36 + c * 36, 74, 28, "#3A3F6E");
      r(x + 14, 42 + c * 36, 40, 5, color);
      r(x + 14, 52 + c * 36, 56, 5, BG);
    }
  }
}

export const IMAGE_BY_CLUB: Readonly<Record<string, { name: string; draw: (r: Rect) => void }>> = {
  "game-jam-lv": { name: "mans-pirmais-limenis.png", draw: level },
  "vtdt-web": { name: "lapas-skice.png", draw: browser },
  "python-pirmie-soli": { name: "diagramma.png", draw: bars },
  "linux-homelab": { name: "terminala-logs.png", draw: terminal },
  "robotikas-pulcins": { name: "robots.png", draw: robot },
  "discord-botu-darbnica": { name: "bota-sarunas-skice.png", draw: chat },
  "hakatona-komanda-bitkrasa": { name: "uzdevumu-dels.png", draw: kanban },
};

export const renderImage = (draw: (r: Rect) => void): Buffer => paint(draw);
