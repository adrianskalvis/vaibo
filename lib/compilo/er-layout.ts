// Compilo SQL (BACKLOG 32): ER shēmas izkārtojums bez DOM mērīšanas, tikai fiksēti izmēri.
import type { SqlSchema } from "./runner-sql";

export const ER_MAX_TABLES = 30;
export const ER_BOX_W = 260;
export const ER_HEAD_H = 28;
export const ER_ROW_H = 22;
const COLS = 2;
const GAP_X = 80;
const GAP_Y = 40;
const PAD = 16;
// Labajā malā vieta cilpām, kas apiet tabulu tajā pašā stabiņā.
const LOOP_ROOM = 56;
const NAME_CHARS = 16;
const TYPE_CHARS = 9;

export type ErColumn = { name: string; type: string; key: string };
export type ErBox = { name: string; x: number; y: number; h: number; columns: ErColumn[] };
export type ErEdge = { from: string; column: string; to: string; d: string };
export type ErLayout = { width: number; height: number; boxes: ErBox[]; edges: ErEdge[]; hidden: number };

export const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

const keyLabel = (pk: boolean, fk: string | null) => [pk && "PK", fk && "FK"].filter(Boolean).join(" ");

// Saite iziet no kolonnas rindas malas, kas ir tuvāk mērķim, un ienāk mērķa galvenes malā.
function edgePath(fromY: number, fromBox: ErBox, toBox: ErBox): string {
  const toY = toBox.y + ER_HEAD_H / 2;
  if (fromBox === toBox) {
    const x = fromBox.x + ER_BOX_W;
    return `M${x},${fromY} C${x + 40},${fromY} ${x + 40},${toY} ${x},${toY}`;
  }
  const sameCol = fromBox.x === toBox.x;
  const right = sameCol || toBox.x > fromBox.x;
  const x1 = right ? fromBox.x + ER_BOX_W : fromBox.x;
  const x2 = sameCol ? toBox.x + ER_BOX_W : right ? toBox.x : toBox.x + ER_BOX_W;
  const bend = sameCol ? 50 : (x2 - x1) / 2;
  const c2 = sameCol ? x2 + bend : x2 - bend;
  return `M${x1},${fromY} C${x1 + bend},${fromY} ${c2},${toY} ${x2},${toY}`;
}

export function erLayout(schema: SqlSchema): ErLayout {
  const tables = schema.tables.slice(0, ER_MAX_TABLES);
  const heights = tables.map((t) => ER_HEAD_H + t.columns.length * ER_ROW_H);
  const rowCount = Math.ceil(tables.length / COLS);
  const rowHeights = Array.from({ length: rowCount }, (_, r) => Math.max(0, ...heights.slice(r * COLS, r * COLS + COLS)));
  const rowTops = rowHeights.map((_, r) => PAD + rowHeights.slice(0, r).reduce((sum, h) => sum + h + GAP_Y, 0));

  const boxes: ErBox[] = tables.map((t, i) => ({
    name: t.name,
    x: PAD + (i % COLS) * (ER_BOX_W + GAP_X),
    y: rowTops[Math.floor(i / COLS)],
    h: heights[i],
    columns: t.columns.map((c) => ({ name: clip(c.name, NAME_CHARS), type: clip(c.type, TYPE_CHARS), key: keyLabel(c.pk, c.fk) })),
  }));
  const byName = new Map(boxes.map((b) => [b.name, b]));

  const edges: ErEdge[] = tables.flatMap((t, i) =>
    t.columns.flatMap((c, ci) => {
      const target = c.fk ? byName.get(c.fk) : undefined;
      if (!c.fk || !target) return [];
      const fromY = boxes[i].y + ER_HEAD_H + ci * ER_ROW_H + ER_ROW_H / 2;
      return [{ from: t.name, column: c.name, to: c.fk, d: edgePath(fromY, boxes[i], target) }];
    }),
  );

  const cols = Math.min(COLS, Math.max(1, tables.length));
  const width = PAD + LOOP_ROOM + cols * ER_BOX_W + (cols - 1) * GAP_X;
  const height = rowCount === 0 ? PAD * 2 : rowTops[rowCount - 1] + rowHeights[rowCount - 1] + PAD;
  return { width, height, boxes, edges, hidden: schema.tables.length - tables.length };
}
