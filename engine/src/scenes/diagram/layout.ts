import type { DiagramDef } from "./schema";

export type Rect = { x: number; y: number; w: number; h: number };

export type BoxPlace = {
  id: string;
  col: number;
  row: number;
  rect: Rect;
  // Where the packet sits when it is at this box: just outside the box, on the side facing the middle.
  anchor: { x: number; y: number };
};

// The area the diagram may use. Kept clear of the title above, the caption below,
// and the buttons TikTok draws on the right edge.
export const AREA = { x: 90, y: 360, w: 900, h: 1040 };
const HEADER_H = 60;
const COL_GAP = 260;
const ROW_GAP = 18;
const MAX_BOX_H = 112;
export const TOKEN_W = 112;
const TOKEN_GAP = 16;

export const layoutDiagram = (def: DiagramDef) => {
  const n = def.columns.length;
  const colW = n === 1 ? 420 : (AREA.w - COL_GAP * (n - 1)) / n;
  const startX = n === 1 ? AREA.x + (AREA.w - colW) / 2 : AREA.x;
  const rows = Math.max(...def.columns.map((c) => c.boxes.length));
  const boxesTop = AREA.y + HEADER_H;
  const boxH = Math.min(MAX_BOX_H, (AREA.h - HEADER_H - 80 - ROW_GAP * (rows - 1)) / rows);

  const columns = def.columns.map((c, col) => ({
    ...c,
    x: startX + col * (colW + COL_GAP),
    w: colW,
  }));

  const boxes = new Map<string, BoxPlace>();
  columns.forEach((c, col) => {
    const facesLeft = n > 1 && col === n - 1;
    c.boxes.forEach((b, row) => {
      const rect = { x: c.x, y: boxesTop + row * (boxH + ROW_GAP), w: colW, h: boxH };
      const anchor = {
        x: facesLeft
          ? rect.x - TOKEN_GAP - TOKEN_W / 2
          : rect.x + rect.w + TOKEN_GAP + TOKEN_W / 2,
        y: rect.y + rect.h / 2,
      };
      boxes.set(b.id, { id: b.id, col, row, rect, anchor });
    });
  });

  return { columns, boxes, boxH, boxesTop, headerY: AREA.y };
};
