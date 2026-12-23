import { average, intervalWord, type Candle, type Interval } from "./candles";
import { newId, type Shape } from "./draw";

/**
 * Reads a chart by measuring it. Everything here has already happened. Nothing guesses what comes next, and the same numbers go to
 * the AI, so it explains our measurements instead of making up its own.
 */
export type Level = { price: number; times: number; at: number };
export type Facts = {
  bars: number; from: number; to: number; last: number; change: number;
  high: number; highAt: number; low: number; lowAt: number;
  /** 0 is the bottom of the range, 100 the top. */
  place: number;
  avg20: number | null; avg50: number | null;
  /** How far a usual bar travels, in percent. */
  swing: number;
  /** Money traded in the last five full bars against the fifty before them. */
  busy: number | null;
  floors: Level[]; ceilings: Level[];
};
const mean = (x: number[]) => x.reduce((a, b) => a + b, 0) / x.length;

/** Prices where the chart turned at least twice, the ones it turned at most often first. */
function turns(c: readonly Candle[], reach: number, side: "h" | "l"): Level[] {
  const K = 3, found: { p: number; t: number }[] = [];
  for (let i = K; i < c.length - K; i++) {
    const x = c[i][side];
    let turn = true;
    for (let j = i - K; j <= i + K && turn; j++) if (j !== i && (side === "h" ? c[j].h > x : c[j].l < x)) turn = false;
    // A flat top is one turn, not several.
    if (turn && !(found.length && c[i - 1][side] === x)) found.push({ p: x, t: c[i].t });
  }
  found.sort((a, b) => a.p - b.p);
  const groups: { p: number; t: number }[][] = [];
  for (const f of found) {
    const g = groups[groups.length - 1];
    if (g && f.p - g[0].p <= reach) g.push(f); else groups.push([f]);
  }
  return groups.filter((g) => g.length > 1).map((g) => ({ price: mean(g.map((x) => x.p)), times: g.length, at: Math.max(...g.map((x) => x.t)) })).sort((a, b) => b.times - a.times || b.at - a.at);
}

export function measure(c: readonly Candle[]): Facts | null {
  if (c.length < 20) return null;
  const first = c[0], end = c[c.length - 1], last = end.c;
  const top = c.reduce((a, b) => (b.h > a.h ? b : a)), low = c.reduce((a, b) => (b.l < a.l ? b : a));
  const reachOf = (i: number) => Math.max(c[i].h - c[i].l, Math.abs(c[i].h - c[i - 1].c), Math.abs(c[i].l - c[i - 1].c));
  const range = mean(c.slice(-15).map((_, k, a) => reachOf(c.length - a.length + k)).filter(Number.isFinite));
  const reach = Math.max(range * 1.2, last * 0.002);
  const full = c.slice(0, -1), before = full.slice(-55, -5);
  const usual = before.length >= 20 ? mean(before.map((x) => x.v)) : 0;
  return {
    bars: c.length, from: first.t, to: end.t, last, change: ((last - first.o) / first.o) * 100,
    high: top.h, highAt: top.t, low: low.l, lowAt: low.t,
    place: top.h === low.l ? 50 : ((last - low.l) / (top.h - low.l)) * 100,
    avg20: average(c, 20).at(-1)?.v ?? null, avg50: average(c, 50).at(-1)?.v ?? null,
    swing: (range / last) * 100,
    busy: usual > 0 ? mean(full.slice(-5).map((x) => x.v)) / usual : null,
    floors: turns(c, reach, "l").filter((x) => x.price < last).slice(0, 2),
    ceilings: turns(c, reach, "h").filter((x) => x.price > last).slice(0, 2),
  };
}

export const usd = (n: number) => `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const pct = (n: number) => `${Math.abs(n).toFixed(Math.abs(n) < 0.1 ? 2 : 1)}%`;
export const when = (t: number, i: Interval) => new Date(t * 1000).toLocaleString("en-GB", { day: "numeric", month: "short", ...(i === "1d" || i === "1w" ? { year: "numeric" } : { hour: "2-digit", minute: "2-digit" }), timeZone: "UTC" });
const often = (n: number) => (n === 2 ? "twice" : `${n} times`);

/** Our own reading, in plain words, for when the AI is off and as the first thing anyone sees. */
export type Part = "price" | "range" | "average" | "turn" | "busy";
export const quickRead = (f: Facts, name: string, i: Interval): string[] => quickParts(f, name, i).map((x) => x.text);
export function quickParts(f: Facts, name: string, i: Interval): { part: Part; text: string }[] {
  const side = (a: number | null) => (a === null ? null : f.last >= a ? "above" : "below");
  const s20 = side(f.avg20), s50 = side(f.avg50);
  const out: { part: Part; text: string }[] = [];
  const add = (part: Part, text: string) => out.push({ part, text });
  add("price", `**${name} is at ${usd(f.last)}**, ${Math.abs(f.change) < 0.05 ? "about where this chart starts" : `${f.change > 0 ? "up" : "down"} ${pct(f.change)} since this chart starts`} on ${when(f.from, "1d")}.`);
  add("range", `It’s near the ${f.place >= 66 ? "top" : f.place <= 33 ? "bottom" : "middle"} of its range. The lowest price was ${usd(f.low)} on ${when(f.lowAt, i)}, and the highest ${usd(f.high)} on ${when(f.highAt, i)}.`);
  if (s20 && s50) add("average", s20 === s50 ? `It’s ${s20} both averages: ${usd(f.avg20!)} over the last 20 bars and ${usd(f.avg50!)} over the last 50.` : `It’s ${s20} its 20-bar average (${usd(f.avg20!)}) but ${s50} its 50-bar average (${usd(f.avg50!)}).`);
  const [lo, hi] = [f.floors[0], f.ceilings[0]];
  if (lo) add("turn", `It stopped falling ${often(lo.times)} near ${usd(lo.price)}.`);
  if (hi) add("turn", `It stopped rising ${often(hi.times)} near ${usd(hi.price)}.`);
  add("busy", `A usual ${intervalWord(i)} bar moves ${pct(f.swing)}${f.busy === null ? "" : f.busy > 1.4 ? ", and more money than usual is trading" : f.busy < 0.6 ? ", and less money than usual is trading" : ""}.`);
  return out;
}
/** Our own marks: only prices we measured. */
export const quickMarks = (f: Facts): Shape[] =>
  [...f.ceilings.map((x) => ({ x, says: "Stopped rising" })), ...f.floors.map((x) => ({ x, says: "Stopped falling" }))].map(({ x, says }) => ({ id: newId(), kind: "level", pts: [{ t: x.at, p: x.price }], color: 2, text: `${says} here ${often(x.times)}`, by: "bulan" }));

/** The last bars and our measurements, written out for the AI. */
export const SENT = 120;
export function chartNotes(c: readonly Candle[], f: Facts, ticker: string, name: string, i: Interval): string {
  const n = (x: number) => x.toFixed(2);
  const lv = (l: Level[]) => (l.length ? l.map((x) => `${n(x.price)} (${x.times} times)`).join(", ") : "none found");
  return [
    `The open chart: ${name} (${ticker}), a tokenized share on BNB, in USDT, ${intervalWord(i)} bars from Binance. Times are UTC.`,
    `Measured by our own code over ${f.bars} bars: last ${n(f.last)}; change ${f.change.toFixed(2)}%; high ${n(f.high)} at ${when(f.highAt, i)}; low ${n(f.low)} at ${when(f.lowAt, i)}; place in range ${f.place.toFixed(0)} of 100; 20-bar average ${f.avg20 === null ? "n/a" : n(f.avg20)}; 50-bar average ${f.avg50 === null ? "n/a" : n(f.avg50)}; a usual bar moves ${f.swing.toFixed(2)}%; stopped falling near: ${lv(f.floors)}; stopped rising near: ${lv(f.ceilings)}.`,
    `The last ${Math.min(SENT, c.length)} bars, as bar number, time, open, high, low, close:`,
    ...c.slice(-SENT).map((x, k) => `${k} ${new Date(x.t * 1000).toISOString().slice(5, 16)} ${n(x.o)} ${n(x.h)} ${n(x.l)} ${n(x.c)}`),
  ].join("\n");
}

const LOADED = /\b(buy|sell|long|short|entry|enter|exit|target|stop|take profit|profit|guarantee\w*|will|predict\w*|forecast\w*|signal|breakout|moon)\b|https?:|www\.|[<>{}[\]]/i;
const PLAIN = { level: "Price line", line: "Line", zone: "Area" } as const;
/**
 * What the AI may put on a chart: up to six lines or areas, on bars it was shown and near prices that traded. Anything else is dropped,
 * and a label that sounds like advice or a promise becomes a plain one.
 */
export function cleanMarks(raw: unknown, c: readonly Candle[]): Shape[] {
  const seen = c.slice(-SENT), list = (raw as { marks?: unknown } | null)?.marks;
  if (!Array.isArray(list) || seen.length < 2) return [];
  const high = Math.max(...seen.map((x) => x.h)), low = Math.min(...seen.map((x) => x.l)), room = (high - low) * 0.15;
  const okP = (x: unknown): x is number => typeof x === "number" && x >= low - room && x <= high + room && x > 0;
  const okB = (x: unknown): x is number => Number.isInteger(x) && (x as number) >= 0 && (x as number) < seen.length;
  const out: Shape[] = [];
  for (const m of list.slice(0, 6) as Record<string, unknown>[]) {
    const kind = m?.kind as keyof typeof PLAIN;
    if (!Object.hasOwn(PLAIN, String(kind)) || !okP(m.from_price) || !okB(m.from_bar)) continue;
    if (kind !== "level" && (!okP(m.to_price) || !okB(m.to_bar) || m.to_bar === m.from_bar)) continue;
    const said = typeof m.label === "string" ? m.label.replace(/\s+/g, " ").trim().slice(0, 32) : "";
    const a = { t: seen[m.from_bar].t, p: m.from_price };
    out.push({ id: newId(), kind: kind === "zone" ? "box" : kind, pts: kind === "level" ? [a] : [a, { t: seen[m.to_bar as number].t, p: m.to_price as number }], color: 2, text: said && !LOADED.test(said) ? said : PLAIN[kind], by: "bulan" });
  }
  return out;
}
