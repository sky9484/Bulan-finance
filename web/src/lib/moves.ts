import type { Candle } from "./candles";
import { COINS } from "./halal";
import { STOCKS } from "./stocks";

/** What a price has done over the last 90 days. Only what happened: nothing here looks ahead. */
export type Move = {
  id: string; name: string; price: number;
  /** Change in percent since yesterday, a week, 30 and 90 days ago. Null when the history is too short. */
  d1: number | null; d7: number | null; d30: number | null; d90: number | null;
  hi: number; lo: number;
  /** The worst fall from a high to a later low in that time, in percent. */
  fall: number;
  /** On how many of those days it closed higher than today, and how many days we have. */
  dearer: number; days: number;
};
export type MoveResult = { status: "live" | "unavailable"; move: Move | null };

/** Everything we can show the past of. Coins and gold trade against a dollar coin on Binance, and shares are the tokens on our Stocks page. */
export type Priced = { id: string; name: string; pair: string | null; stock: boolean; words: string[] };
const SAME: Record<string, string> = { BTCB: "BTC", wBETH: "ETH" };
const MORE: [string, string][] = [["DOGE", "Dogecoin"], ["SHIB", "Shiba Inu"], ["TRX", "Tron"], ["SUI", "Sui"], ["TON", "Toncoin"], ["PEPE", "Pepe"], ["APT", "Aptos"], ["ARB", "Arbitrum"]];
export const PRICED: readonly Priced[] = [
  ...COINS.filter((c) => !c.money && c.sym !== "USDD").map((c) => ({ id: c.sym, name: c.name, pair: `${SAME[c.sym] ?? c.sym}USDT`, stock: false, words: [c.name.toLowerCase()] })),
  ...MORE.map(([id, name]) => ({ id, name, pair: `${id}USDT`, stock: false, words: [name.toLowerCase()] })),
  { id: "GOLD", name: "Gold", pair: "PAXGUSDT", stock: false, words: ["gold", "emas", "paxg"] },
  ...STOCKS.map((s) => ({ id: s.ticker, name: s.name, pair: null, stock: true, words: [s.name.toLowerCase(), ...({ SPY: ["s&p", "s&p 500", "sp500"], QQQ: ["nasdaq", "nasdaq 100"], GOOGL: ["google"], META: ["facebook"] }[s.ticker as string] ?? [])] })),
];
export const pricedBy = (id: string) => PRICED.find((p) => p.id === id) ?? null;
export const daysUrl = (pair: string) => `https://data-api.binance.vision/api/v3/klines?symbol=${pair}&interval=1d&limit=91`;

export function moveFrom(id: string, name: string, bars: readonly Candle[]): Move | null {
  const c = bars.slice(-91), n = c.length, now = c[n - 1]?.c;
  if (n < 8 || !(now > 0)) return null;
  const since = (d: number) => { const then = c[n - 1 - d]?.c; return then > 0 ? (now / then - 1) * 100 : null; };
  let top = 0, fall = 0;
  for (const x of c) { top = Math.max(top, x.c); fall = Math.max(fall, 1 - x.c / top); }
  const past = c.slice(0, -1);
  return { id, name, price: now, d1: since(1), d7: since(7), d30: since(30), d90: since(90), hi: Math.max(...c.map((x) => x.h)), lo: Math.min(...c.map((x) => x.l)), fall: fall * 100, dearer: past.filter((x) => x.c > now).length, days: past.length };
}
