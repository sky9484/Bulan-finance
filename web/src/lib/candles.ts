import { ATLAS_FEEDS } from "./atlas";

/** One bar: what a share cost at the start, at most, at least and at the end, and how much USDT traded. `t` is in seconds. */
export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };
export const INTERVALS = [["15m", "15m", "15-minute"], ["1h", "1h", "1-hour"], ["4h", "4h", "4-hour"], ["1d", "1D", "daily"], ["1w", "1W", "weekly"]] as const;
export type Interval = (typeof INTERVALS)[number][0];
export const STEP: Record<Interval, number> = { "15m": 900, "1h": 3600, "4h": 14_400, "1d": 86_400, "1w": 604_800 };
export const isInterval = (x: unknown): x is Interval => typeof x === "string" && Object.hasOwn(STEP, x);
export const intervalWord = (i: Interval) => INTERVALS.find((x) => x[0] === i)![2];

/** The pair on Binance, like AAPLBUSDT. The token's name comes from the oracle list, so the two always agree. */
export const pairOf = (ticker: string) => `${ATLAS_FEEDS[ticker].symbol.split("/")[0]}USDT`;
export const BARS = 600;
export const candlesUrl = (ticker: string, i: Interval) => `https://data-api.binance.vision/api/v3/klines?symbol=${pairOf(ticker)}&interval=${i}&limit=${BARS}`;
export type CandlesResult = { status: "live" | "unavailable"; source: "Binance"; candles: Candle[] };

/** Pure: Binance rows to bars, oldest first. A row that doesn't make sense is dropped, never repaired. */
export function parseCandles(body: unknown): Candle[] {
  const out: Candle[] = [];
  for (const r of Array.isArray(body) ? body : []) {
    if (!Array.isArray(r)) continue;
    const [t, o, h, l, c, v] = [r[0], r[1], r[2], r[3], r[4], r[7]].map(Number);
    if (![t, o, h, l, c, v].every(Number.isFinite) || l <= 0 || v < 0 || h < Math.max(o, c) || l > Math.min(o, c)) continue;
    const at = Math.floor(t / 1000);
    if (out.length && at <= out[out.length - 1].t) continue;
    out.push({ t: at, o, h, l, c, v });
  }
  return out;
}
/** The average closing price of the last `n` bars, at every bar that has `n` behind it. */
export function average(c: readonly Candle[], n: number): { t: number; v: number }[] {
  const out: { t: number; v: number }[] = [];
  let sum = 0;
  c.forEach((x, i) => {
    sum += x.c - (i >= n ? c[i - n].c : 0);
    if (i >= n - 1) out.push({ t: x.t, v: sum / n });
  });
  return out;
}
