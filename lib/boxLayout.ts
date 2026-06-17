import type { TLShape } from "tldraw";

export const BOX_W = 170;
export const BOX_H = 90;
export const GAP = 80;
export const ROW_GAP = 50;

export function getNextBoxPosition(
  source: TLShape | undefined,
  rowOffset = 0
): { x: number; y: number } {
  const x = source ? source.x + ((source as any).props?.w ?? BOX_W) + GAP : 200;
  const baseY = source ? source.y : 200;
  const y = baseY + rowOffset * (BOX_H + ROW_GAP);
  return { x, y };
}

export function getArrowEndpoints(
  source: TLShape | undefined,
  boxX: number,
  boxY: number
): { sx: number; sy: number; ex: number; ey: number } {
  const sw = source ? ((source as any).props?.w ?? BOX_W) : BOX_W;
  const sh = source ? ((source as any).props?.h ?? BOX_H) : BOX_H;
  const sx = source ? source.x + sw : boxX - GAP;
  const sy = source ? source.y + sh / 2 : boxY + BOX_H / 2;
  const ex = boxX;
  const ey = boxY + BOX_H / 2;
  return { sx, sy, ex, ey };
}
