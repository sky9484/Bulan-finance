/** Drawings on a chart. Each point is a time and a price, so a drawing stays on its bars when you zoom, scroll or change the interval. */
export type Point = { t: number; p: number };
export const POINTS = { line: 2, level: 1, box: 2, bracket: 3, measure: 2, text: 1 } as const;
export type Kind = keyof typeof POINTS;
export type Shape = { id: string; kind: Kind; pts: Point[]; color: number; text?: string; by?: "bulan" };
export const COLORS = 5, MOST = 80, LABEL = 60;
export const KIND_NAME: Record<Kind, string> = { line: "Line", level: "Price line", box: "Box", bracket: "Bracket", measure: "Measure", text: "Note" };

let count = 0;
export const newId = () => `${Date.now().toString(36)}${(count++).toString(36)}`;
const point = (x: unknown): Point | null => {
  const { t, p } = (x ?? {}) as { t?: unknown; p?: unknown };
  return typeof t === "number" && Number.isFinite(t) && typeof p === "number" && Number.isFinite(p) && p > 0 ? { t, p } : null;
};
/** Only whole, sensible drawings come back from a save. */
export function cleanShapes(raw: unknown): Shape[] {
  const out: Shape[] = [];
  for (const r of Array.isArray(raw) ? raw.slice(0, MOST) : []) {
    const s = (r ?? {}) as Record<string, unknown>;
    if (typeof s.kind !== "string" || !Object.hasOwn(POINTS, s.kind) || !Array.isArray(s.pts)) continue;
    const kind = s.kind as Kind, pts = s.pts.map(point);
    if (pts.length !== POINTS[kind] || pts.some((x) => !x)) continue;
    const text = typeof s.text === "string" ? s.text.trim().slice(0, LABEL) : undefined;
    if (kind === "text" && !text) continue;
    out.push({ id: newId(), kind, pts: pts as Point[], color: Number.isInteger(s.color) && (s.color as number) >= 0 && (s.color as number) < COLORS ? (s.color as number) : 0, ...(text && { text }) });
  }
  return out;
}

/** Where a time falls among the bars. Between two bars it's a fraction, and past either end it carries on at the same pace. */
export function toIndex(times: readonly number[], step: number, t: number): number {
  const n = times.length;
  if (!n) return 0;
  if (t <= times[0]) return (t - times[0]) / step;
  if (t >= times[n - 1]) return n - 1 + (t - times[n - 1]) / step;
  let a = 0, b = n - 1;
  while (b - a > 1) { const m = (a + b) >> 1; if (times[m] <= t) a = m; else b = m; }
  return a + (t - times[a]) / (times[b] - times[a]);
}
export function toTime(times: readonly number[], step: number, i: number): number {
  const n = times.length;
  if (!n) return 0;
  if (i <= 0) return Math.round(times[0] + i * step);
  if (i >= n - 1) return Math.round(times[n - 1] + (i - n + 1) * step);
  const a = Math.floor(i);
  return Math.round(times[a] + (i - a) * (times[a + 1] - times[a]));
}

/** Drag from your entry to your target. The stop starts half as far the other way, and all three can be moved. */
export const bracketFrom = (a: Point, b: Point): Point[] => [a, b, { t: b.t, p: Math.max(a.p - (b.p - a.p) / 2, a.p * 0.01) }];
/** What a bracket says: how far to the target, how far to the stop, and how the two compare. */
export function bracketSays([e, t, s]: readonly Point[]) {
  const up = ((t.p - e.p) / e.p) * 100, down = ((s.p - e.p) / e.p) * 100;
  return { up, down, ratio: down === 0 ? null : Math.abs(up / down) };
}

export type XY = { x: number; y: number };
/** The dots you can drag. A box has one on every corner. */
export function handles(kind: Kind, p: readonly XY[]): XY[] {
  if (kind === "level" || kind === "text") return [];
  if (kind === "box" || kind === "measure") return [p[0], p[1], { x: p[0].x, y: p[1].y }, { x: p[1].x, y: p[0].y }];
  return [...p];
}
/** Moves one dot, or the whole drawing when `handle` is null. */
export function moved(s: Shape, handle: number | null, shift: (p: Point) => Point, to: Point): Shape {
  const pts = s.pts.map((p) => ({ ...p }));
  if (handle === null) {
    const next = pts.map(shift);
    return next.every((p) => p.p > 0) ? { ...s, pts: s.kind === "level" ? [{ t: pts[0].t, p: next[0].p }] : next } : s;
  }
  if (to.p <= 0) return s;
  if ((s.kind === "box" || s.kind === "measure") && handle > 1) {
    pts[handle - 2].t = to.t;
    pts[3 - handle].p = to.p;
  } else pts[handle] = to;
  if (s.kind === "bracket" && handle > 0) pts[3 - handle].t = to.t;
  return { ...s, pts };
}
const near = (a: XY, b: XY, m: XY) => {
  const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
  const k = len ? Math.max(0, Math.min(1, ((m.x - a.x) * dx + (m.y - a.y) * dy) / len)) : 0;
  return Math.hypot(m.x - a.x - k * dx, m.y - a.y - k * dy);
};
/** Is the pointer on this drawing? Gives a dot's number, "body", or null. Inside a box counts only once it's picked, so the chart still scrolls. */
export function touches(kind: Kind, p: readonly XY[], m: XY, picked: boolean, reach: number, textWidth = 0): number | "body" | null {
  if (picked) {
    const h = handles(kind, p).findIndex((d) => Math.hypot(d.x - m.x, d.y - m.y) <= reach * 1.6);
    if (h >= 0) return h;
  }
  if (kind === "level") return Math.abs(p[0].y - m.y) <= reach ? "body" : null;
  if (kind === "line") return near(p[0], p[1], m) <= reach ? "body" : null;
  if (kind === "text") return m.x >= p[0].x - reach && m.x <= p[0].x + textWidth + reach && Math.abs(m.y - p[0].y) <= 11 + reach ? "body" : null;
  const ys = kind === "bracket" ? [p[1].y, p[2].y] : [p[0].y, p[1].y];
  const [x1, x2] = [Math.min(p[0].x, p[1].x), Math.max(p[0].x, p[1].x)], [y1, y2] = [Math.min(...ys), Math.max(...ys)];
  const c = [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }];
  if (picked && m.x >= x1 && m.x <= x2 && m.y >= y1 && m.y <= y2) return "body";
  if (c.some((a, i) => near(a, c[(i + 1) % 4], m) <= reach)) return "body";
  return kind === "bracket" && near({ x: x1, y: p[0].y }, { x: x2, y: p[0].y }, m) <= reach ? "body" : null;
}
