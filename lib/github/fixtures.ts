// GitHub maketa atbildes e2e testiem (GITHUB_MOCK=1, playwright.config.ts). Produkcijā tas nekad neieslēdzas.
// Repozitoriji: vaibo-demo/kosmosa-spele (publisks ar README), jebkurš cits vaibo-demo/* ir "nav atrasts".
import type { TreeEntry } from "./parse";

export const MOCK_OWNER = "vaibo-demo";

const GAME_JS = `// Kosmosa spēle: kuģis lido, asteroīdi krīt.
const canvas = document.querySelector("canvas");
const ctx = canvas.getContext("2d");

const ship = { x: 160, y: 300, speed: 4 };
const rocks = [];
let score = 0;

function spawnRock() {
  rocks.push({ x: Math.random() * 320, y: -20, r: 8 + Math.random() * 12 });
}

function update() {
  for (const rock of rocks) rock.y += 2;
  score += 1;
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#ffd23f";
  ctx.fillRect(ship.x - 10, ship.y - 10, 20, 20);
  for (const rock of rocks) {
    ctx.beginPath();
    ctx.arc(rock.x, rock.y, rock.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillText("Punkti: " + score, 10, 20);
}

setInterval(spawnRock, 800);
function loop() {
  update();
  draw();
  requestAnimationFrame(loop);
}
loop();
`;

const README = `# Kosmosa spēle

Maza canvas spēle, ko uztaisījām VTDT spēļu vakarā.

| Taustiņš | Darbība |
| --- | --- |
| ← → | Kustēties |
| Atstarpe | Šaut |

\`\`\`js
const ship = { x: 160, y: 300 };
\`\`\`

<script>window.__xss = 1</script>

[Spēlē šeit](javascript:window.__xss=2)
`;

export const MOCK_FILES: Readonly<Record<string, string>> = {
  "README.md": README,
  "index.html": `<!doctype html>\n<html lang="lv">\n<body>\n  <canvas width="320" height="360"></canvas>\n  <script src="src/game.js"></script>\n</body>\n</html>\n`,
  "src/game.js": GAME_JS,
  "src/lib/util.js": `export function clamp(n, min, max) {\n  return Math.min(max, Math.max(min, n));\n}\n`,
  "assets/kugis.png": "\u0089PNG\r\n\u001a\n\u0000\u0000",
};

export const MOCK_REPO = "kosmosa-spele";
export const MOCK_BRANCH = "main";

export const MOCK_TREE: readonly TreeEntry[] = [
  { path: "assets", type: "tree", size: null },
  { path: "src", type: "tree", size: null },
  { path: "src/lib", type: "tree", size: null },
  ...Object.entries(MOCK_FILES).map(([path, text]) => ({ path, type: "blob" as const, size: text.length })),
];
