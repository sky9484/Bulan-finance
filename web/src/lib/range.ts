/**
 * Maths for a price range in a PancakeSwap pool. Whole numbers where a transaction depends on it, plain ones where it's only shown.
 * A price is always "how many of the second coin one of the first costs".
 */

/** From `lo` to `hi`. Zero and Infinity together mean every price there is. */
export type Range = { lo: number; hi: number };
export const EVERY: Range = { lo: 0, hi: Infinity };
export const isEvery = (r: Range) => r.lo <= 0 && r.hi === Infinity;
export const around = (now: number, percent: number): Range => ({ lo: now / (1 + percent / 100), hi: now * (1 + percent / 100) });

/** What one unit of liquidity is made of at price `p`. Outside the range it's all one coin. */
function hold(p: number, r: Range) {
  const at = Math.min(r.hi, Math.max(r.lo, p));
  return { a: 1 / Math.sqrt(at) - 1 / Math.sqrt(r.hi), b: Math.sqrt(at) - Math.sqrt(r.lo) };
}

export type Position = { worth: number; held: number; inRange: boolean; left: "a" | "b" | "both" };
/** What `size` put in at price `now` is worth once the price is `later`, before fees. `held` is the same two coins left alone. */
export function position(size: number, r: Range, now: number, later: number): Position {
  const was = hold(now, r), is = hold(later, r), k = size / (was.a * now + was.b);
  const inRange = later >= r.lo && later <= r.hi;
  return { worth: k * (is.a * later + is.b), held: k * (was.a * later + was.b), inRange, left: inRange ? "both" : later < r.lo ? "a" : "b" };
}
/** How much of the money goes in as the first coin, from 0 to 1. */
export function firstCoin(r: Range, now: number) {
  const h = hold(now, r);
  return (h.a * now) / (h.a * now + h.b);
}
/** Liquidity that `size` of the second coin buys. Nothing is at work while the price is outside. */
export function atWork(size: number, r: Range, now: number) {
  if (now < r.lo || now > r.hi) return 0;
  const h = hold(now, r);
  return size / (h.a * now + h.b);
}

/** From price `p` up to the next step, this much liquidity is in use. */
export type Step = { p: number; l: number };
export const liquidityAt = (steps: readonly Step[], p: number) => { let l = 0; for (const s of steps) { if (s.p > p) break; l = s.l; } return l; };
/** Money between two prices, counted in the second coin at today's price: above it the pool holds the first coin, below it the second. */
export function moneyBetween(steps: readonly Step[], from: number, to: number, now: number) {
  let sum = 0;
  for (let i = 0; i < steps.length; i++) {
    const lo = Math.max(from, steps[i].p), hi = Math.min(to, steps[i + 1]?.p ?? Infinity);
    if (hi <= lo || steps[i].l <= 0) continue;
    const mid = Math.min(hi, Math.max(lo, now));
    sum += steps[i].l * ((Math.sqrt(mid) - Math.sqrt(lo)) + (1 / Math.sqrt(mid) - 1 / Math.sqrt(hi)) * now);
  }
  return sum;
}
/** What `size` dollars would earn in a year, in percent, if today's trading went on and the price stayed inside. */
export function yearly(p: { fees: number; money: number; price: number; usd: number }, steps: readonly Step[], size: number, r: Range): number | null {
  const mine = atWork(size / p.usd, r, p.price), others = liquidityAt(steps, p.price);
  if (!(others > 0) || !(size > 0)) return null;
  return (p.fees * p.money * (mine / (others + mine))) / size;
}

/** A price in as few figures as still make sense. */
export function fmtPrice(p: number): string {
  if (p === Infinity) return "Any";
  if (!(p > 0)) return "0";
  return p.toLocaleString("en-US", { maximumSignificantDigits: Math.max(5, Math.floor(Math.log10(p)) + 1) });
}
/** A round step for a scale this wide, so prices land on 42,500 and not 42,487.3. */
export function niceStep(width: number): number {
  const raw = width / 250, ten = 10 ** Math.floor(Math.log10(raw)), n = raw / ten;
  return (n < 1.5 ? 1 : n < 3.5 ? 2 : n < 7.5 ? 5 : 10) * ten;
}
/** Typed text to a price. Null when it isn't one. */
export const readPrice = (s: string): number | null => { const n = Number(s.replace(/[,\s]/g, "")); return s.trim() && Number.isFinite(n) && n > 0 ? n : null; };

/* The contract's own numbers. It keeps prices as whole steps called ticks, each 0.01% apart. */
export const MAX_TICK = 887272;
const Q96 = 2n ** 96n, MAX256 = 2n ** 256n - 1n;
const FACTORS = [
  0xfffcb933bd6fad37aa2d162d1a594001n, 0xfff97272373d413259a46990580e213an, 0xfff2e50f5f656932ef12357cf3c7fdccn, 0xffe5caca7e10e4e61c3624eaa0941cd0n,
  0xffcb9843d60f6159c9db58835c926644n, 0xff973b41fa98c081472e6896dfb254c0n, 0xff2ea16466c96a3843ec78b326b52861n, 0xfe5dee046a99a2a811c461f1969c3053n,
  0xfcbe86c7900a88aedcffc83b479aa3a4n, 0xf987a7253ac413176f2b074cf7815e54n, 0xf3392b0822b70005940c7a398e4b70f3n, 0xe7159475a2c29b7443b29c7fa6e889d9n,
  0xd097f3bdfd2022b8845ad8f792aa5825n, 0xa9f746462d870fdf8a65dc1f90e061e5n, 0x70d869a156d2a1b890bb3df62baf32f7n, 0x31be135f97d08fd981231505542fcfa6n,
  0x9aa508b5b7a84e1c677de54f3e99bc9n, 0x5d6af8dedb81196699c329225ee604n, 0x2216e584f5fa1ea926041bedfe98n, 0x48a170391f7dc42444e8fa2n,
];
/** The square root of a tick's price, times 2^96: exactly what the contract works out for the same tick. */
export function sqrtAt(tick: number): bigint {
  const n = Math.abs(tick);
  if (!Number.isInteger(tick) || n > MAX_TICK) throw new RangeError("No such tick");
  let r = 1n << 128n;
  FACTORS.forEach((f, i) => { if (n & (1 << i)) r = (r * f) >> 128n; });
  if (tick > 0) r = MAX256 / r;
  return (r >> 32n) + (r & 0xffffffffn ? 1n : 0n);
}
/** Raw price, second token per first, before any difference in decimals. */
export const priceAt = (tick: number) => 1.0001 ** tick;
export const priceOf = (sqrt: bigint) => { const s = Number(sqrt) / Number(Q96); return s * s; };
/** The nearest tick a pool with this spacing can use. */
export function tickNear(price: number, spacing: number): number {
  const most = Math.floor(MAX_TICK / spacing) * spacing;
  if (!(price > 0)) return -most;
  if (price === Infinity) return most;
  return Math.max(-most, Math.min(most, Math.round(Math.log(price) / Math.log(1.0001) / spacing) * spacing)) + 0;
}
/** What a position holds at the pool's price, rounded down the way the contract pays out. */
export function amountsFor(l: bigint, now: bigint, lo: bigint, hi: bigint): [bigint, bigint] {
  const first = (a: bigint, b: bigint) => ((l << 96n) * (b - a)) / b / a, second = (a: bigint, b: bigint) => (l * (b - a)) / Q96;
  return now <= lo ? [first(lo, hi), 0n] : now >= hi ? [0n, second(lo, hi)] : [first(now, hi), second(lo, now)];
}
/** The liquidity these amounts fill. The coin there's less of decides. */
export function liquidityFor(x: bigint, y: bigint, now: bigint, lo: bigint, hi: bigint): bigint {
  const first = (a: bigint, b: bigint) => (x * ((a * b) / Q96)) / (b - a), second = (a: bigint, b: bigint) => (y * Q96) / (b - a);
  if (now <= lo) return first(lo, hi);
  if (now >= hi) return second(lo, hi);
  const f = first(now, hi), s = second(lo, now);
  return f < s ? f : s;
}
/** How much of the other token goes in beside this much of one. Null when that token isn't used in this range. */
export function beside(amount: bigint, which: 0 | 1, now: bigint, lo: bigint, hi: bigint): bigint | null {
  if (which === 0 ? now >= hi : now <= lo) return null;
  const at = now < lo ? lo : now > hi ? hi : now;
  const l = which === 0 ? (amount * ((at * hi) / Q96)) / (hi - at) : (amount * Q96) / (at - lo);
  return amountsFor(l, now, lo, hi)[which === 0 ? 1 : 0];
}
