/**
 * The line between a card and the picture. It leaves the card level, turns once along a shared rail, and arrives level, so
 * several lines meet as one tidy bracket. Corners are round, and shrink when there isn't room for them.
 */
const n = (v: number) => Math.round(v * 10) / 10;
export function rail(x1: number, y1: number, along: number, x2: number, y2: number, round = 16): string {
  const dy = y2 - y1;
  if (Math.abs(dy) < 1.5) return `M${n(x1)} ${n(y1)}L${n(x2)} ${n(y2)}`;
  const way = Math.sign(x2 - x1) || 1, down = Math.sign(dy);
  const r = Math.max(0, Math.min(round, Math.abs(dy) / 2, Math.abs(along - x1), Math.abs(x2 - along)));
  return `M${n(x1)} ${n(y1)}H${n(along - way * r)}Q${n(along)} ${n(y1)} ${n(along)} ${n(y1 + down * r)}V${n(y2 - down * r)}Q${n(along)} ${n(y2)} ${n(along + way * r)} ${n(y2)}H${n(x2)}`;
}
